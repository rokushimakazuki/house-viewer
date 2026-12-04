// 家具を動かす・消す（12/5）。右下の「動かす」を押している間だけ働く。
// ・家具を指（マウス）で引っぱる＝床の上を動く（1cm 刻み）。何もない所を引っぱると、今までどおり見回す・回す
// ・タップ＝選ぶ。上の板で 90°・15° 回す／消す／元の位置に戻す。消した物は板の「消した物」から出せる
// ・ダイニングテーブルは「イスもいっしょに」（テーブルから 1.2m 以内のイス）
// 動かした量はこの端末に覚えておく（localStorage 'move_u'）。元の位置からのずれで覚えるので、モデルを直しても崩れない
import * as THREE from 'three';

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
const st = { on: false, sel: null, drag: null, withChairs: true, box: null };
const d = () => window._dbg;
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };
const nameOf = (id) => NAMES[id] || (window._store && window._store.byId[id] && window._store.byId[id].name) || id;

// ---- 見つけて登録する（モデルを読み直したときにも） ----
function register(o, id) {
  if (objs[id] === o) return;
  o.userData.moveId = id;
  if (!o.userData.mvBase) o.userData.mvBase = { x: o.position.x, z: o.position.z, ry: o.rotation.y };
  objs[id] = o; applySaved(id);
}
function hook() {
  const x = d(); if (!x || !x.rig) return;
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
function chairsNear(id) {
  if (id !== 'dtable' || !st.withChairs) return [];
  const t = objs.dtable; return Object.keys(objs).filter((k) => k.startsWith('chair') && objs[k].visible && Math.hypot(objs[k].position.x - t.position.x, objs[k].position.z - t.position.z) < 1.2);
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
  for (const k of Object.keys(objs)) { delete saved[k]; const o = objs[k]; if (o.userData.mvHidden) { o.userData.mvHidden = false; o.visible = true; } applySaved(k); }
  saved = {}; try { localStorage.removeItem(KEY); } catch (e) { /* なくてもよい */ }
  select(null);
}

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
    box.innerHTML = `<div><b style="color:#ffb27a">${nameOf(id)}</b>　<span class="sub">${offsetTxt(id)}</span></div>`;
    const row = document.createElement('div');
    btn(row, '↻ 90°回す', () => rotate(id, -Math.PI / 2));
    btn(row, '↻ 15°', () => rotate(id, -Math.PI / 12));
    btn(row, '↺ 15°', () => rotate(id, Math.PI / 12));
    btn(row, '消す', () => hide(id));
    btn(row, '元の位置に', () => reset(id));
    box.append(row);
    if (id === 'dtable') {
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
  if (Object.keys(saved).length) { const r = document.createElement('div'); r.style.marginTop = '4px'; btn(r, 'ぜんぶ元に戻す', resetAll); pn.append(r); }
}
function setOn(on) {
  st.on = on; mb.classList.toggle('on', on); mb.innerHTML = on ? '動かす<br>中' : '家具を<br>動かす';
  if (on) {
    hook();
    if (window._measure && window._measure.on) { const m = document.getElementById('measb'); m && m.click(); }   // 測るとは同時に使わない
    window._design && window._design.closePop && window._design.closePop(); window._store && window._store.closePop && window._store.closePop();
    // スマホ：下の操作をたたんで、家具の見える所を広くする（終わったら戻す）
    const bar = document.getElementById('bar'), bm = document.getElementById('barmin');
    if (innerWidth < 700 && bar && bm && bar.getBoundingClientRect().height > 0 && !bar.classList.contains('min')) { bm.click(); st.folded = true; }
  } else {
    select(null);
    if (st.folded) { st.folded = false; const bar = document.getElementById('bar'), bm = document.getElementById('barmin'); if (bar && bm && bar.classList.contains('min')) bm.click(); }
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
}, 500);

window._move = { setOn, select, objs, saved: () => saved, resetAll, pickId, get on() { return st.on; } };
