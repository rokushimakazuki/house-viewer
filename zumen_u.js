// 工務店の電気配線図（12/4 版）のコンセント・スイッチ・照明を 3D に置く（12/20）。
// 図面の写真を通り芯で平面に直して読んだ位置（平面図の cm。北西の角が 0,0）。10〜20cm ほどずれることがある。
// 壁の物は、近くの壁に当てて壁の面に付ける。照明は真上の天井に付ける。高さは図面の凡例の「特記なき場合」の標準。
// 「電気・付箋」の板の「図面の電気」で出す・隠す（この端末に覚える）。印をタップすると名前が出る（tap_u.js）
import * as THREE from 'three';

const d = () => window._dbg;
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };
const PX = (x) => (x - 477.75) / 100, PZ = (y) => (y - 409.5) / 100;
const FLY = { 1: 0.59, 2: 3.58, L: 4.58 };

// 種類：名前・標準の高さ（cm）・色・置き方（wall 壁／ceil 天井／free その場所）
const K = {
  L: ['ダウンライト', 0, 0xffc83a, 'ceil'],
  C: ['照明（引掛シーリング）', 0, 0xffa020, 'ceil'],
  B: ['ブラケット照明（壁の照明）', 220, 0xffb347, 'wall'],
  S: ['スイッチ', 120, 0xe8792f, 'wall'],
  O: ['コンセント（2口）', 25, 0x2b7bd6, 'wall'],
  E: ['コンセント（アース付き）', 25, 0x1f5fb0, 'wall'],
  W: ['外の防水コンセント', 25, 0x3f8fbf, 'wall'],
  A: ['エアコン用の専用コンセント', 190, 0x9b4fc0, 'wall'],
  D: ['機器の電源（直結・専用）', 40, 0x6b6f75, 'free'],
  T: ['テレビの端子', 25, 0x2e9e5b, 'wall'],
  N: ['LAN の端子', 25, 0x24806a, 'wall'],
  I: ['インターホン（親機）', 140, 0xc0392b, 'wall'],
  R: ['給湯器のリモコン', 140, 0xb5651d, 'wall'],
  P: ['テレビの分配器', 140, 0x7a8a3a, 'wall'],
};
// [種類, x, y, 階, 部屋, メモ, 高さ（標準と違うときだけ）]
const ITEMS = [
  // ---- 1階 ----
  ['L', 85, 58, 1, '玄関', '人感センサー'], ['L', 88, 178, 1, '玄関', '人感センサー'], ['O', 67, 131, 1, '玄関', ''],
  ['L', 251, 108, 1, 'シューズクローク', ''],
  ['S', 204, 210, 1, 'ホール', ''], ['S', 194, 255, 1, 'ホール', '4つ並び（玄関・ホールなど）'],
  ['L', 111, 293, 1, 'ホール', ''], ['L', 183, 454, 1, 'ホール（トイレの前）', ''],
  ['S', 250, 346, 1, 'ホール（LDK・階段の入口）', '3つ並び'], ['S', 240, 375, 1, '階段の下', '3路（1階と2階の両方で点け消し）'],
  ['E', 51, 397, 1, '手洗い', ''], ['S', 155, 467, 1, 'トイレの前', '2つ並び（トイレの照明・換気）'],
  ['L', 69, 496, 1, 'トイレ', ''], ['E', 19, 528, 1, 'トイレ', '温水洗浄便座'],
  ['S', 126, 647, 1, '書斎', ''], ['L', 113, 726, 1, '書斎', ''], ['O', 14, 799, 1, '書斎', ''],
  ['A', 426, 20, 1, 'ダイニング', 'エアコン（北の壁。上に穴＝スリーブ）'], ['O', 426, 40, 1, 'ダイニング', 'エアコンの下'],
  ['E', 613, 11, 1, 'キッチン', '北の壁・高さ1100（家電用）', 110], ['E', 737, 11, 1, 'キッチン', '北の壁・高さ1100（家電用）', 110], ['E', 847, 8, 1, 'キッチン', '北の壁・高さ1100（家電用）', 110],
  ['L', 633, 93, 1, 'キッチン', ''], ['L', 723, 85, 1, 'キッチン', ''], ['L', 819, 83, 1, 'キッチン', ''], ['L', 911, 83, 1, 'パントリー', ''],
  ['D', 635, 184, 1, 'キッチン（アイランド）', 'タッチレス水栓の電源'], ['D', 724, 158, 1, 'キッチン（アイランド）', 'キッチン用'],
  ['D', 706, 181, 1, 'キッチン（アイランド）', '食洗機用'], ['D', 793, 185, 1, 'キッチン（アイランド）', 'IH（200V）'],
  ['E', 912, 206, 1, 'キッチン', '冷蔵庫（高さ2000）', 200],
  ['I', 920, 133, 1, 'キッチンの奥', '図面の小さな箱（インターホンの親機と読みました。違うかも）'], ['R', 940, 133, 1, 'キッチンの奥', '台所リモコン'],
  ['L', 479, 204, 1, 'ダイニング', 'テーブルの上'], ['L', 537, 204, 1, 'ダイニング', 'テーブルの上'],
  ['S', 346, 382, 1, 'LDK（和室の入口）', '3つ並び'],
  ['L', 410, 455, 1, '和室', '折り上げ天井'], ['L', 499, 455, 1, '和室', '折り上げ天井'], ['L', 410, 545, 1, '和室', '折り上げ天井'], ['L', 499, 545, 1, '和室', '折り上げ天井'],
  ['O', 337, 467, 1, '和室', ''],
  ['L', 677, 408, 1, 'リビング', ''], ['L', 863, 408, 1, 'リビング', ''], ['L', 677, 588, 1, 'リビング', ''], ['L', 863, 588, 1, 'リビング', ''],
  ['C', 770, 496, 1, 'リビングの吹抜け', '吹抜けの真ん中（シーリングファンなど）'],
  ['N', 940, 462, 1, 'リビング', 'テレビの壁（ふかし壁・ゲームニッチ・上に間接照明）'], ['T', 940, 476, 1, 'リビング', 'テレビの壁'], ['O', 940, 490, 1, 'リビング', 'テレビの壁'],
  ['W', 454, 645, 1, '外（和室の南）', '庭で使うコンセント'], ['W', 770, 645, 1, '外（リビングの南）', '庭で使うコンセント'],
  // ---- 2階 ----
  ['O', 106, 8, 2, '脱衣所', ''], ['S', 163, 79, 2, '脱衣所', '2つ並び'], ['L', 133, 85, 2, '脱衣所', ''],
  ['D', 342, 46, 2, '浴室', '浴室の機器'], ['O', 264, 142, 2, '脱衣所', '照明の点検口の上方'],
  ['P', 249, 161, 2, '脱衣所', 'テレビの分配器'], ['R', 297, 161, 2, '脱衣所', 'お風呂の給湯リモコン（脱衣所側）'],
  ['S', 104, 128, 2, '脱衣所', '脱衣所の照明。図面では脱衣所の西の壁（y161）。そこは小さな収納の扉になったので、ここでは扉の北に寄せた'], ['B', 17, 248, 2, '洗面所', '鏡の横の照明', 200], ['B', 17, 294, 2, '洗面所', '鏡の横の照明', 200],
  ['O', 36, 279, 2, '洗面所', '洗面台の横'], ['S', 125, 351, 2, '洗面所', ''],
  ['L', 299, 228, 2, 'トイレ', ''], ['E', 392, 204, 2, 'トイレ', '温水洗浄便座'], ['O', 426, 204, 2, '廊下', ''],
  ['S', 272, 285, 2, '廊下（トイレの入口の横）', '2つ並び＋3路。図面では x247（トイレの西を収納にしたので、ここでは入口の横に寄せた）'], ['L', 455, 322, 2, '廊下', ''],
  ['E', 34, 380, 2, 'ランドリー', '洗濯機（高さ1300）', 130], ['S', 126, 441, 2, 'ランドリー', ''],
  ['L', 183, 454, 2, '廊下（階段の西）', '人感センサー'], ['L', 91, 499, 2, 'ランドリー', ''], ['L', 135, 726, 2, 'WIC', ''],
  ['S', 168, 561, 2, '階段', '3路（1階と2階の両方で点け消し）'], ['B', 305, 535, 2, '階段', '階段の壁の照明'], ['B', 155, 614, 2, '階段', '階段の壁の照明'],
  ['S', 351, 397, 2, '洋室1', '入口'], ['O', 337, 438, 2, '洋室1', ''], ['O', 572, 383, 2, '洋室1', ''], ['C', 475, 501, 2, '洋室1', ''],
  ['O', 565, 596, 2, '洋室1', ''], ['A', 567, 617, 2, '洋室1', 'エアコン'],
  ['A', 659, 15, 2, '洋室2', 'エアコン'], ['O', 659, 36, 2, '洋室2', ''], ['C', 565, 141, 2, '洋室2', ''], ['O', 663, 258, 2, '洋室2', ''],
  ['O', 698, 15, 2, '洋室3', ''], ['A', 933, 12, 2, '洋室3', 'エアコン'], ['O', 933, 34, 2, '洋室3', ''], ['C', 817, 178, 2, '洋室3', ''],
  ['S', 660, 345, 2, '洋室3', '2つ並び'], ['O', 935, 346, 2, '洋室3', ''],
  // ---- ロフト ----
  ['L', 728, 464, 'L', 'ロフト', ''], ['L', 728, 555, 'L', 'ロフト', ''],
];
const HOUSE = new Set(['found', 'wall', 'accent', 'woodceil', 'tread', 'kitchen', 'counter', 'baseboard', 'siding', 'washdoor']);
const FLOORS = new Set(['floor', 'tatami', 'tile']);
const CEILS = new Set(['ceiling', 'oriage', 'woodceil', 'soffit']);

let G = null, on = false;
try { on = localStorage.getItem('zumen_on') === '1'; } catch (e) { /* なくても動く */ }

function label(text, col) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 34;
  g.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  const w = Math.ceil(g.measureText(text).width) + 24; c.width = w; c.height = fs + 18;
  g.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  g.fillStyle = 'rgba(255,255,255,0.93)'; g.strokeStyle = col; g.lineWidth = 5;
  g.beginPath(); g.roundRect(3, 3, w - 6, c.height - 6, 10); g.fill(); g.stroke();
  g.fillStyle = '#222'; g.textBaseline = 'middle'; g.fillText(text, 12, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, transparent: true }));
  const h = 0.06; s.scale.set(h * w / c.height, h, 1); s.renderOrder = 998; s.center.set(0.5, 0);
  return s;
}
const SHORT = { L: 'DL', C: '照明', B: '壁の照明', S: 'スイッチ', O: 'コンセント', E: 'アース付', W: '外の防水', A: 'エアコン', D: '電源', T: 'TV', N: 'LAN', I: 'インターホン', R: '給湯リモコン', P: '分配器' };

function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
function build() {
  const x = d(); if (!x || !x.furn || !x.rig) return false;
  const meshes = []; x.rig.traverse((o) => { if (o.isMesh && o.material && visibleChain(o)) meshes.push(o); });
  if (!meshes.some((o) => o.material.name === 'wall')) return false;   // 家がまだ読めていない
  const rc = new THREE.Raycaster(); rc.firstHitOnly = false;
  const toW = (v) => x.furn.localToWorld(v.clone()), toL = (v) => x.furn.worldToLocal(v.clone());
  const dirW = (v) => v.clone().transformDirection(x.furn.matrixWorld);
  const cast = (pL, dL, far, set) => {
    rc.set(toW(pL), dirW(dL)); rc.far = far;
    for (const h of rc.intersectObjects(meshes, false)) if (set.has(h.object.material.name) && h.face) {
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      return { p: toL(h.point), n: n.transformDirection(new THREE.Matrix4().copy(x.furn.matrixWorld).invert()), dist: h.distance };
    }
    return null;
  };
  G = new THREE.Group(); G.name = 'zumen';
  for (const [k, px, py, fl, room, memo, hh] of ITEMS) {
    const [name, h0, col, how] = K[k], h = hh ?? h0;
    let fy = FLY[fl];
    const base = new THREE.Vector3(PX(px), fy + 1.0, PZ(py));
    const fh = cast(base, new THREE.Vector3(0, -1, 0), 1.3, k === 'B' ? new Set([...FLOORS, 'tread']) : FLOORS);
    if (fh) fy = fh.p.y;
    const g = new THREE.Group();
    const info = { name, room, memo, h, fl, how };
    if (how === 'ceil') {
      const ch = cast(new THREE.Vector3(PX(px), fy + 0.5, PZ(py)), new THREE.Vector3(0, 1, 0), 6, CEILS);
      const y = ch ? ch.p.y - 0.012 : fy + 2.4;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 24), new THREE.MeshBasicMaterial({ color: col }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), new THREE.MeshBasicMaterial({ color: 0x5a4300 }));
      ring.rotation.x = Math.PI / 2; g.add(disc, ring); g.position.set(PX(px), y, PZ(py));
      const lb = label(SHORT[k], '#c99a00'); lb.center.set(0.5, 1); lb.position.y = -0.04; g.add(lb);
      info.h = Math.round((y - fy) * 100); info.ceil = true;
    } else {
      const p = new THREE.Vector3(PX(px), fy + h / 100, PZ(py));
      let best = null;
      if (how === 'wall') for (const dv of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const r = cast(p, new THREE.Vector3(dv[0], 0, dv[1]), 0.45, HOUSE);
        if (r && Math.abs(r.n.y) < 0.3 && (!best || r.dist < best.dist)) best = r;
      }
      const plate = new THREE.Mesh(new THREE.BoxGeometry(k === 'S' || k === 'I' || k === 'R' ? 0.09 : 0.075, k === 'I' ? 0.15 : 0.12, 0.02), new THREE.MeshBasicMaterial({ color: col }));
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 0.012), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      edge.position.z = -0.006; g.add(edge, plate);
      if (best) {
        const n = best.n.setY(0).normalize();
        g.position.copy(best.p).addScaledVector(n, 0.012); g.position.y = p.y;
        g.rotation.y = Math.atan2(n.x, n.z);
      } else { g.position.copy(p); }
      const lb = label(SHORT[k] + (k === 'D' ? '' : ' ' + h), '#' + col.toString(16).padStart(6, '0')); lb.position.set(0, 0.08, 0.03); g.add(lb);
      info.snap = !!best;
    }
    g.traverse((o) => { o.userData.zumen = info; o.userData.noOcc = true; });
    G.add(g);
  }
  x.furn.add(G); G.visible = on; inval();
  return true;
}
function set(v) {
  on = !!v; try { localStorage.setItem('zumen_on', on ? '1' : '0'); } catch (e) { /* なくても動く */ }
  if (!G) { (function wait(n) { if (build()) return; if (n < 60) setTimeout(() => wait(n + 1), 1000); })(0); }
  else { G.visible = on; inval(); }
}
window._zumen = { set, get on() { return on; }, ITEMS, K };
if (on) set(true);
