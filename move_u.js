// 家具を動かす・消す（12/5）。右下の「動かす」を押している間だけ働く。
// ・家具を指（マウス）で引っぱる＝床の上を動く（1cm 刻み）。何もない所を引っぱると、今までどおり見回す・回す
// ・タップ＝選ぶ。上の板で 90°・15° 回す／消す／元の位置に戻す。消した物は板の「消した物」から出せる
// ・ダイニングテーブルは「イスもいっしょに」（テーブルから 1.2m 以内のイス）
// 動かした量はこの端末に覚えておく（localStorage 'move_u'）。元の位置からのずれで覚えるので、モデルを直しても崩れない
// ＋家具を足す（12/5）：catalog_u.js の家具を目の前の床に置く。置いた家具も同じように動かす・回す。「消す」は取り除く（'move_add_u' に覚える）
import * as THREE from 'three';
import { CATALOG, ITEMS, sizeTxt, buildItem } from './catalog_u.js';

const KEY = 'move_u';
const NAMES = {
  dtable: 'ダイニングテーブル', sofa: 'ソファ', modern_coffee_table_01: 'ローテーブル', potted_plant_02: '観葉植物', rug: 'ラグ',
  bed1: 'ベッド（洋室3・北）', bed2: 'ベッド（洋室3・中）', bed3: 'ベッド（洋室3・南）', bed4: 'ベッド', bed5: 'ベッド',
};
for (let i = 1; i <= 6; i++) NAMES['chair' + i] = 'ダイニングのイス';
// 収納のうち、置いてあるだけの物（作り付けの棚・キッチンの収納などは動かさない）
const STORE_IDS = ['stroller', 'balls', 'desk', 'files', 'bench', 'toys', 'kitchen_toy', 'slide', 'mat', 'kidchest', 'kidrack', 'wicdr',
  'shed', 'bikes', 'dolls', 'tree', 'photos', 'cases', 'lofttoys', 'camp'];

let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
const objs = {};   // id → Object3D（いま画面にある物）
const st = { on: false, sel: null, drag: null, withChairs: true, box: null, cat: false };
const d = () => window._dbg;
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };
// 足した家具：{ u: 番号, t: カタログの id, v: 大きさの番号, x, y, z, r }（家具の置き場 furn の中の位置・m）
const ADD_KEY = 'move_add_u';
let adds = [];
try { adds = JSON.parse(localStorage.getItem(ADD_KEY) || '[]') || []; } catch (e) { adds = []; }
adds = Array.isArray(adds) ? adds.filter((a) => a && ITEMS[a.t] && isFinite(a.x) && isFinite(a.z)) : [];
// ---- 最初の案の家具（12/5 見直し）。電気の最初の案（marks_u.js）といっしょに考えた置き方。動かす・消すは自由 ----
// もとのモデルの位置からのずれ（m・rad）。ここが「元の位置」になる（「元に戻す」でここへ戻る）
// ・テーブルとイス：北へ20cm。南の列の後ろ（和室の段まで）約62→82cm、北の列の後ろ（キッチンへの通り道）約115→95cm
// ・ソファ（出したとき）を西へ10cm、ローテーブルを東へ10cm：間が10→30cm
// ・ベッド：壁とのすき間をなくす（子どもが挟まらない）。洋室3は東と北の壁へ（足元の通り道 約39→52cm）、洋室2は西と北の壁へ（枕元のUSB）、
//   洋室1は南枕にして南東の角へ（エアコンが頭の上から足元へ吹く）
const DEF_POS = {
  dtable: { dz: -0.2 }, chair1: { dz: -0.2 }, chair2: { dz: -0.2 }, chair3: { dz: -0.2 }, chair4: { dz: -0.2 }, chair5: { dz: -0.2 }, chair6: { dz: -0.2 },
  sofa: { dx: -0.1 }, modern_coffee_table_01: { dx: 0.1 },
  bed1: { dx: 0.125, dz: -0.055 }, bed2: { dx: 0.125, dz: -0.055 }, bed3: { dx: 0.125, dz: -0.055 },
  bed4: { dx: -0.51, dz: -0.05 }, bed5: { dx: 0.085, dz: -0.01, r: Math.PI },
};
// 前から動かしていた物は、見た目の位置を変えない（覚えていたずれを、新しい「元の位置」からのずれに直す）
if (+(localStorage.getItem('move_def_u') || 0) < 1) {
  for (const [id, D] of Object.entries(DEF_POS)) {
    const s = saved[id]; if (!s) continue;
    s.dx = +((s.dx || 0) - (D.dx || 0)).toFixed(3); s.dz = +((s.dz || 0) - (D.dz || 0)).toFixed(3); s.r = +((s.r || 0) - (D.r || 0)).toFixed(4);
    if (!s.dx && !s.dz && !s.r && !s.hid) delete saved[id];
  }
  try { localStorage.setItem(KEY, JSON.stringify(saved)); localStorage.setItem('move_def_u', '1'); } catch (e) { /* 保存できなくても見られる */ }
}
// 最初から足しておく家具（この端末で1回だけ。取り除いたら、もう出さない）
// ランドセルラック（ダイニングの北西の角。入居時は幼稚園の身支度）／将来の机（洋室1の西の壁・洋室2の東の壁。コンセントはその高さ）
// 12/5 テレビは壁掛けにしたので、テレビボードは出さない（前に出していた端末では、動かしていなければ片付ける。足すのは「家具を足す」から）
const DEF_ADDS = [
  { t: 'randoseru', v: 0, x: -1.078, y: 0.59, z: -3.84, r: 0 },
  { t: 'kiddesk', v: 0, x: -1.238, y: 3.59, z: 1.605, r: 1.5708 },
  { t: 'kiddesk', v: 0, x: 1.693, y: 3.59, z: -2.395, r: -1.5708 },
];
const addDefVer = +(localStorage.getItem('move_adddef_u') || 0);
if (addDefVer < 2) {
  if (addDefVer < 1) {
    let u = adds.reduce((mx, a) => Math.max(mx, a.u), 0);
    for (const a of DEF_ADDS) adds.push({ u: ++u, ...a, def: 1 });
  } else adds = adds.filter((a) => !(a.def && a.t === 'tvboard' && !a.v && Math.abs(a.x - 4.374) < 0.005 && Math.abs(a.z - 0.945) < 0.005 && Math.abs(a.r + 1.5708) < 0.001));
  try { localStorage.setItem(ADD_KEY, JSON.stringify(adds)); localStorage.setItem('move_adddef_u', '2'); } catch (e) { /* 保存できなくても見られる */ }
}
const isAdd = (id) => id && id.startsWith('add_');
const addOf = (id) => adds.find((a) => 'add_' + a.u === id);
const saveAdds = () => { try { localStorage.setItem(ADD_KEY, JSON.stringify(adds)); } catch (e) { /* 保存できなくても置ける */ } };
const nameOf = (id) => {
  if (isAdd(id)) { const a = addOf(id), it = a && ITEMS[a.t]; return it ? it.name + ' ' + sizeTxt(it.sizes[a.v] || it.sizes[0]) : '家具'; }
  return NAMES[id] || (window._store && window._store.byId[id] && window._store.byId[id].name) || id;
};

// ---- 見つけて登録する（モデルを読み直したときにも） ----
function register(o, id) {
  if (objs[id] === o) return;
  o.userData.moveId = id;
  if (!o.userData.mvBase) { const D = DEF_POS[id] || {}; o.userData.mvBase = { x: o.position.x + (D.dx || 0), z: o.position.z + (D.dz || 0), ry: o.rotation.y + (D.r || 0) }; }
  objs[id] = o; applySaved(id);
}
function buildAdd(a) {
  const x = d(); if (!x || !x.furn || !ITEMS[a.t]) return null;
  const id = 'add_' + a.u, old = objs[id];
  const g = buildItem(a.t, a.v); g.position.set(a.x, a.y, a.z); g.rotation.y = a.r;
  g.userData.moveId = id; g.userData.mvBase = old ? old.userData.mvBase : { x: a.x, z: a.z, ry: a.r };
  if (old && old.parent) old.parent.remove(old);
  x.furn.add(g); objs[id] = g; inval(); return g;
}
let addsBuilt = false;
function hook() {
  const x = d(); if (!x || !x.rig) return;
  if (!addsBuilt && x.furn) { addsBuilt = true; for (const a of adds) buildAdd(a); }
  x.rig.traverse((o) => { if (o.userData.moveId && objs[o.userData.moveId] !== o) register(o, o.userData.moveId); if (o.name === 'rug' && o.isMesh && objs.rug !== o) register(o, 'rug'); });
  const S = window._store;
  if (S) for (const id of STORE_IDS) { const u = S.byId[id]; if (u && u.group && objs[id] !== u.group) register(u.group, id); }
}
setInterval(hook, 1500);

// ---- 覚えた量を当てる・覚える ----
function applySaved(id) {
  const o = objs[id], s = saved[id], b = o.userData.mvBase; if (!o) return;
  o.position.x = b.x + (s ? s.dx : 0); o.position.z = b.z + (s ? s.dz : 0); o.rotation.y = b.ry + (s ? s.r : 0);
  if (id === 'sofa') return;   // ソファの出し入れは「ソファを出す」ボタンの決まりに任せる
  const hid = !!(s && s.hid);
  if (hid !== !!o.userData.mvHidden) { o.userData.mvHidden = hid; o.visible = !hid; }
  inval();
}
function remember(id) {
  const o = objs[id]; if (!o) return; const b = o.userData.mvBase;
  if (isAdd(id)) { const a = addOf(id); if (a) { a.x = +o.position.x.toFixed(3); a.z = +o.position.z.toFixed(3); a.r = +o.rotation.y.toFixed(4); saveAdds(); } return; }
  const s = { dx: +(o.position.x - b.x).toFixed(3), dz: +(o.position.z - b.z).toFixed(3), r: +(o.rotation.y - b.ry).toFixed(4), hid: !!o.userData.mvHidden };
  if (!s.dx && !s.dz && !s.r && !s.hid) delete saved[id]; else saved[id] = s;
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* 保存できなくても動かせる */ }
}

// ---- タップした所の家具 ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
function setRay(cx, cy) {
  const x = d(), r = x.renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  x.camera.updateMatrixWorld(); ray.setFromCamera(ndc, x.camera);
}
function movableOf(o) { for (; o; o = o.parent) if (o.userData.moveId && objs[o.userData.moveId] === o) return o.userData.moveId; return null; }
function pickId(cx, cy) {
  const x = d(); if (!x) return null;
  setRay(cx, cy); ray.firstHitOnly = false;
  for (const h of ray.intersectObject(x.rig, true)) {
    const o = h.object;
    if (!(o.isMesh || o.isSprite) || o.userData.measure || !visibleChain(o)) continue;
    const id = movableOf(o); if (id) return { id, point: h.point.clone() };
    if (o.isSprite) continue;   // 名札は通り抜ける
    const m = o.material; if (m && (m.name === 'glass' || (m.transparent && m.opacity < 0.3))) continue;
    return null;   // 一番手前が壁・床など＝家具ではない
  }
  return null;
}
// 指の下の、高さ y（世界）の水平面の点
const _p = new THREE.Vector3();
function floorPoint(cx, cy, y) { setRay(cx, cy); const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y); return ray.ray.intersectPlane(pl, _p) ? _p.clone() : null; }

// ---- 動かす・回す（テーブルはイスもいっしょに） ----
const isTable = (id) => id === 'dtable' || (isAdd(id) && (addOf(id) || {}).t === 'dtable');
const isChair = (id) => id.startsWith('chair') || (isAdd(id) && (addOf(id) || {}).t === 'dchair');
function chairsNear(id) {
  if (!isTable(id) || !st.withChairs) return [];
  const t = objs[id]; return Object.keys(objs).filter((k) => isChair(k) && objs[k].visible && objs[k].parent === t.parent && Math.hypot(objs[k].position.x - t.position.x, objs[k].position.z - t.position.z) < 1.2);
}
function moveBy(id, dx, dz, ids) { for (const k of [id, ...(ids || [])]) { const o = objs[k]; o.position.x += dx; o.position.z += dz; } }
function snap(id, ids) {   // 元の位置から 1cm 刻みに（イスはテーブルと同じだけ）
  const o = objs[id], b = o.userData.mvBase;
  const ex = b.x + Math.round((o.position.x - b.x) * 100) / 100 - o.position.x, ez = b.z + Math.round((o.position.z - b.z) * 100) / 100 - o.position.z;
  moveBy(id, ex, ez, ids);
}
function rotate(id, a) {
  const o = objs[id], ids = chairsNear(id), c = Math.cos(a), s = Math.sin(a);
  for (const k of ids) {   // テーブルの中心のまわりにイスも回す
    const q = objs[k], vx = q.position.x - o.position.x, vz = q.position.z - o.position.z;
    q.position.x = o.position.x + vx * c + vz * s; q.position.z = o.position.z - vx * s + vz * c; q.rotation.y += a; remember(k);
  }
  o.rotation.y += a; remember(id); updBox(); panel();
}
function hide(id) {
  if (isAdd(id)) {   // 足した家具は取り除く
    const o = objs[id]; if (o && o.parent) o.parent.remove(o); delete objs[id];
    adds = adds.filter((a) => 'add_' + a.u !== id); saveAdds(); select(null); return;
  }
  if (id === 'sofa') { window._sofa && window._sofa.set(false); }
  else { const o = objs[id]; o.userData.mvHidden = true; o.visible = false; remember(id); }
  if (st.sel === id) select(null); else panel(); inval();
}
function unhide(id) { const o = objs[id]; if (!o) return; o.userData.mvHidden = false; o.visible = true; remember(id); select(id); inval(); }
function reset(id) {
  const ids = chairsNear(id);
  for (const k of [id, ...ids]) { delete saved[k]; const o = objs[k]; o.userData.mvHidden = false; applySaved(k); o.visible = k === 'sofa' ? o.visible : true; remember(k); }
  updBox(); panel();
}
function resetAll() {
  for (const k of Object.keys(objs).filter((k) => !isAdd(k))) { delete saved[k]; const o = objs[k]; if (o.userData.mvHidden) { o.userData.mvHidden = false; o.visible = true; } applySaved(k); }
  saved = {}; try { localStorage.removeItem(KEY); } catch (e) { /* なくてもよい */ }
  select(null);
}

// ---- 家具を足す：目の前（中から見ているとき）か、見ている所の真ん中（外から）の床に、こちらを向けて置く ----
const _dn = new THREE.Raycaster();
function placeSpot() {
  const x = d(), cam = x.camera, furn = x.furn; cam.updateMatrixWorld();
  const cp = cam.getWorldPosition(new THREE.Vector3()), f = cam.getWorldDirection(new THREE.Vector3()); f.y = 0;
  if (f.lengthSq() < 1e-6) f.set(0, 0, -1); f.normalize();
  let P, floorY = null;
  if (x.inside && x.inside.on) {
    P = cp.clone().addScaledVector(f, 1.6);
    _dn.set(new THREE.Vector3(P.x, cp.y, P.z), new THREE.Vector3(0, -1, 0)); _dn.far = 3.5; _dn.camera = cam;
    for (const h of _dn.intersectObject(x.rig, true)) {
      const o = h.object; if (!o.isMesh || !visibleChain(o) || o.userData.person || movableOf(o) || !h.face) continue;
      const m = o.material; if (m && m.transparent && m.opacity < 0.5) continue;
      const n = h.face.normal.clone().transformDirection(o.matrixWorld); if (n.y < 0.7) continue;
      floorY = h.point.y; break;
    }
    if (floorY == null) floorY = cp.y - 1.5;
    P.y = floorY;
  } else { P = x.orbit ? x.orbit.target.clone() : new THREE.Vector3(); }
  const L = furn.worldToLocal(P.clone()), C = furn.worldToLocal(cp.clone());
  if (!(x.inside && x.inside.on)) L.y = 0.59;   // 外から：1階の床
  const r = Math.round(Math.atan2(C.x - L.x, C.z - L.z) / (Math.PI / 2)) * (Math.PI / 2);   // 正面をこちらへ（90°刻み）
  // 前に足した物とぴったり重ならないよう、横へ少しずつずらす
  const sx = Math.cos(r), sz = -Math.sin(r), L0 = L.clone();
  for (let k = 1; k <= 6 && adds.some((a) => Math.hypot(a.x - L.x, a.z - L.z) < 0.5 && Math.abs(a.y - L.y) < 0.3); k++) {
    const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7; L.x = L0.x + sx * s; L.z = L0.z + sz * s;
  }
  return { x: +L.x.toFixed(3), y: +L.y.toFixed(3), z: +L.z.toFixed(3), r };
}
function addItem(t, v = 0) {
  if (!ITEMS[t]) return;
  const u = adds.reduce((mx, a) => Math.max(mx, a.u), 0) + 1, sp = placeSpot();
  const a = { u, t, v, ...sp }; adds.push(a); saveAdds();
  buildAdd(a); st.cat = false; select('add_' + u);
}
function resize(id, v) { const a = addOf(id); if (!a) return; a.v = v; saveAdds(); buildAdd(a); updBox(); select(id); }

// ---- 選んだ物の枠 ----
function select(id) {
  st.sel = id; const x = d();
  if (st.box) { st.box.parent && st.box.parent.remove(st.box); st.box.geometry.dispose(); st.box = null; }
  if (id && x) {
    st.box = new THREE.BoxHelper(objs[id], 0xff7a2f); st.box.material.depthTest = false; st.box.material.transparent = true; st.box.renderOrder = 999;
    st.box.raycast = () => {}; x.scene.add(st.box);
  }
  panel(); inval();
}
function updBox() { if (st.box && st.sel) { st.box.setFromObject(objs[st.sel]); inval(); } }

// ---- 上の板 ----
const css = `
#mvpanel{position:fixed;left:50%;top:max(40px,calc(env(safe-area-inset-top,0px) + 40px));transform:translateX(-50%);z-index:52;display:none;width:min(540px,94vw);max-height:46vh;overflow-y:auto;background:rgba(28,30,33,.94);color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 20px rgba(0,0,0,.4);font:14px/1.5 "Hiragino Sans","Yu Gothic",sans-serif}
#mvpanel button{padding:7px 11px;border-radius:10px;border:1px solid #555;background:#2c2f33;color:#fff;font-size:14px;margin:3px 4px 0 0}
#mvpanel button.acc{background:#e86a33;border-color:#e86a33;font-weight:700}
#mvpanel .sub{color:#b8bcc0;font-size:12.5px}
#mvpanel .chip{padding:4px 9px;font-size:13px}
@media (max-width:520px){#mvpanel{width:96vw;max-height:40vh;padding:8px 9px;font-size:13px;box-sizing:border-box}#mvpanel button{padding:5px 8px;font-size:13px;margin:2px 3px 0 0}#mvpanel .chip{padding:3px 7px;font-size:12.5px}#mvpanel .sub{font-size:12px}}
#moveb{position:fixed;right:12px;bottom:max(144px,calc(env(safe-area-inset-bottom,0px) + 144px));z-index:40;width:52px;height:52px;padding:0;border-radius:50%;border:1px solid var(--line,#555);background:var(--card,rgba(30,32,35,.8));backdrop-filter:blur(6px);color:var(--fg,#fff);font-size:12px;line-height:1.1;user-select:none;-webkit-user-select:none}
#moveb.on{background:var(--accent,#e86a33);color:#fff;border-color:var(--accent,#e86a33)}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
const pn = document.createElement('div'); pn.id = 'mvpanel'; document.body.append(pn);
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) pn.addEventListener(ev, (e) => e.stopPropagation());
const mb = document.createElement('button'); mb.id = 'moveb'; mb.title = '家具を動かす・消す'; mb.innerHTML = '家具を<br>動かす'; document.body.append(mb);
mb.onclick = () => setOn(!st.on);

const cmTxt = (m) => Math.round(Math.abs(m) * 100) + 'cm';
function offsetTxt(id) {
  const o = objs[id], b = o.userData.mvBase, dx = o.position.x - b.x, dz = o.position.z - b.z;
  let r = Math.round((o.rotation.y - b.ry) * 180 / Math.PI) % 360; if (r > 180) r -= 360; if (r <= -180) r += 360;
  const p = [];
  if (Math.abs(dx) >= 0.005) p.push((dx > 0 ? '東へ ' : '西へ ') + cmTxt(dx));
  if (Math.abs(dz) >= 0.005) p.push((dz > 0 ? '南へ ' : '北へ ') + cmTxt(dz));
  if (r) p.push((r > 0 ? '左回りに ' : '右回りに ') + Math.abs(r) + '°');
  return p.length ? '元の位置から ' + p.join('・') : '元の位置';
}
function btn(parent, label, f, cls) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = f; parent.append(b); return b; }
function panel() {
  if (!st.on) { pn.style.display = 'none'; return; }
  pn.innerHTML = ''; pn.style.display = 'block';
  const h = document.createElement('div'); h.style.cssText = 'display:flex;align-items:center;gap:8px';
  h.innerHTML = '<b>家具を動かす</b><span class="sub" style="flex:1">家具を指で引っぱる＝動く／タップ＝選ぶ</span>';
  btn(h, '✕ 終わる', () => setOn(false), 'acc'); pn.append(h);
  if (st.sel && objs[st.sel]) {
    const id = st.sel, box = document.createElement('div'); box.style.marginTop = '6px';
    box.innerHTML = `<div><b style="color:#ffb27a">${nameOf(id)}</b>　<span class="sub">${isAdd(id) ? '足した家具（大きさは一般的な製品の目安）' : offsetTxt(id)}</span></div>`;
    const row = document.createElement('div');
    btn(row, '↻ 90°回す', () => rotate(id, -Math.PI / 2));
    btn(row, '↻ 15°', () => rotate(id, -Math.PI / 12));
    btn(row, '↺ 15°', () => rotate(id, Math.PI / 12));
    btn(row, isAdd(id) ? '取り除く' : '消す', () => hide(id));
    if (!isAdd(id)) btn(row, '元の位置に', () => reset(id));
    if (isAdd(id)) {   // 大きさを選び直す
      const a = addOf(id), it = ITEMS[a.t];
      if (it.sizes.length > 1) {
        const sel = document.createElement('select'); sel.style.cssText = 'font-size:14px;padding:6px;margin:3px 4px 0 0;border-radius:8px';
        it.sizes.forEach((sz, i) => { const o = document.createElement('option'); o.value = i; o.textContent = `${sz[0]}×${sz[1]}cm・高さ${sz[2]}cm`; sel.append(o); });
        sel.value = a.v; sel.onchange = () => resize(id, +sel.value); row.append(sel);
      } else { const sp = document.createElement('span'); sp.className = 'sub'; const sz = it.sizes[0]; sp.textContent = `　高さ${sz[2]}cm`; row.append(sp); }
    }
    box.append(row);
    if (isTable(id)) {
      const l = document.createElement('label'); l.className = 'sub'; l.style.display = 'block'; l.style.marginTop = '4px';
      const c = document.createElement('input'); c.type = 'checkbox'; c.checked = st.withChairs; c.onchange = () => { st.withChairs = c.checked; };
      l.append(c, ' イスもいっしょに動かす・回す（テーブルから1.2m以内のイス）'); box.append(l);
    }
    pn.append(box);
  }
  const hidden = Object.keys(objs).filter((k) => objs[k].userData.mvHidden);
  if (hidden.length) {
    const hd = document.createElement('div'); hd.style.marginTop = '6px'; hd.innerHTML = '<span class="sub">消した物（タップで出す）：</span>';
    for (const k of hidden) btn(hd, nameOf(k), () => unhide(k), 'chip');
    pn.append(hd);
  }
  // ＋家具を足す
  const ar = document.createElement('div'); ar.style.marginTop = '6px';
  btn(ar, st.cat ? '▲ 家具を足すのをやめる' : '＋ 家具を足す', () => { st.cat = !st.cat; panel(); });
  if (Object.keys(saved).length) btn(ar, 'ぜんぶ元に戻す', resetAll);
  pn.append(ar);
  if (st.cat) {
    const c = document.createElement('div'); c.style.cssText = 'margin-top:4px;border-top:1px solid #444;padding-top:4px';
    c.innerHTML = '<div class="sub">タップすると目の前の床に置きます（大きさは一般的な製品の目安。置いた後で選び直せます）</div>';
    for (const [, label, list] of CATALOG) {
      const r = document.createElement('div'); r.innerHTML = `<span class="sub">${label}：</span>`;
      for (const it of list) btn(r, `${it[1]}`, () => addItem(it[0], 0), 'chip');
      c.append(r);
    }
    pn.append(c);
  }
  const mine = adds.filter((a) => objs['add_' + a.u]);
  if (mine.length) {
    const r = document.createElement('div'); r.style.marginTop = '4px'; r.innerHTML = '<span class="sub">足した家具（タップで選ぶ）：</span>';
    for (const a of mine) btn(r, nameOf('add_' + a.u), () => select('add_' + a.u), 'chip');
    pn.append(r);
  }
}
function setOn(on) {
  st.on = on; mb.classList.toggle('on', on); mb.innerHTML = on ? '動かす<br>中' : '家具を<br>動かす';
  if (on) {
    hook();
    if (window._marks && window._marks.on) window._marks.setOn(false);   // 電気・付箋とは同時に使わない
    if (window._measure && window._measure.on) { const m = document.getElementById('measb'); m && m.click(); }   // 測るとは同時に使わない
    window._design && window._design.closePop && window._design.closePop(); window._store && window._store.closePop && window._store.closePop();
    // スマホ：下の操作をたたんで、家具の見える所を広くする（終わったら戻す）
    const bar = document.getElementById('bar'), bm = document.getElementById('barmin');
    if (innerWidth < 700 && bar && bm && bar.getBoundingClientRect().height > 0 && !bar.classList.contains('min')) { bm.click(); st.folded = true; }
    const ui = document.getElementById('ui'), hd = document.getElementById('hide');   // スマホ：外から見るときの説明カードもたたむ
    if (innerWidth < 700 && ui && hd && ui.style.display !== 'none' && ui.getBoundingClientRect().height > 0) { hd.click(); st.uiHid = true; }
  } else {
    select(null); st.cat = false;
    if (st.folded) { st.folded = false; const bar = document.getElementById('bar'), bm = document.getElementById('barmin'); if (bar && bm && bar.classList.contains('min')) bm.click(); }
    if (st.uiHid) { st.uiHid = false; const ui = document.getElementById('ui'), sh = document.getElementById('show'); if (ui && sh && ui.style.display === 'none' && !(window._dbg && window._dbg.inside && window._dbg.inside.on)) sh.click(); }
  }
  panel();
}
// 測るを始めたら、動かすはやめる
document.addEventListener('click', (e) => { if (st.on && e.target && e.target.id === 'measb') setTimeout(() => { if (window._measure && window._measure.on) setOn(false); }, 0); }, true);

// ---- 指の操作：家具の上で押したときだけ、見回し・色選びより先に受け取る ----
const ptrs = new Set();
addEventListener('pointerdown', (e) => {
  const x = d(); if (!st.on || !x || e.target !== x.renderer.domElement) return;
  ptrs.add(e.pointerId);
  if (ptrs.size > 1) { if (st.drag) endDrag(); return; }   // 2本指は今までどおり（進む・拡大）
  const hit = pickId(e.clientX, e.clientY);
  if (!hit) return;
  const id = hit.id;   // 家具ではない所：見回す・回す
  e.stopPropagation(); e.preventDefault();
  if (st.sel !== id) select(id);
  const y = hit.point.y, p = floorPoint(e.clientX, e.clientY, y);   // つかんだ所の高さの水平面の上で動かす（指の下に物がついてくる）
  st.drag = { id, y, p0: p, x0: e.clientX, y0: e.clientY, moved: false, ids: chairsNear(id), pid: e.pointerId };
}, true);
addEventListener('pointermove', (e) => {
  const g = st.drag; if (!g || e.pointerId !== g.pid) return;
  e.stopPropagation(); e.preventDefault();
  if (!g.moved && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 6) return;
  g.moved = true;
  const p = floorPoint(e.clientX, e.clientY, g.y); if (!p || !g.p0) return;
  const o = objs[g.id], par = o.parent;
  const a = par.worldToLocal(g.p0.clone()), b = par.worldToLocal(p.clone());
  let dx = b.x - a.x, dz = b.z - a.z; const L = Math.hypot(dx, dz);
  if (L > 3) { dx *= 3 / L; dz *= 3 / L; }   // 地平線の近くで指が飛んだとき
  moveBy(g.id, dx, dz, g.ids); g.p0 = p; updBox();
}, true);
function endDrag() {
  const g = st.drag; st.drag = null; if (!g) return;
  if (g.moved) { snap(g.id, g.ids); for (const k of [g.id, ...g.ids]) remember(k); updBox(); }
  panel();
}
const up = (e) => { ptrs.delete(e.pointerId); const g = st.drag; if (!g || e.pointerId !== g.pid) return; e.stopPropagation(); endDrag(); };
addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);

// XR（Quest）の中では板とボタンを出さない
setInterval(() => {
  const x = d(), xr = !!(x && x.renderer.xr.isPresenting); mb.style.display = xr ? 'none' : ''; if (xr && st.on) setOn(false);
  // 中から見るときの下の操作に重ならないよう、その上に置く
  const bar = document.getElementById('bar'), r = bar ? bar.getBoundingClientRect() : null;   // 固定の板は offsetParent が null なので、大きさで見る
  mb.style.bottom = r && r.height > 0 ? Math.max(144, innerHeight - r.top + 8) + 'px' : '';
  if (!addsBuilt) hook();
}, 500);

window._move = { setOn, select, objs, saved: () => saved, resetAll, pickId, addItem, adds: () => adds, get on() { return st.on; } };
