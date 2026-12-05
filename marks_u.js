// 電気（コンセント・スイッチ）と付箋（12/5）。右下の「電気・付箋」を押している間だけ、タップで置ける。
// ・電気：壁をタップ＝今選んでいる種類をその壁に置く（高さは「標準の高さ」か、タップした高さ）。置いた物をタップ＝選ぶ（高さ・種類・メモ・移す・消す）
// ・付箋：気になる所をタップ → 文字を書いて「貼る」。一覧から、その付箋を貼ったときの見え方に戻れる
// ・「平面図と一覧」：番号を付けた平面図（間取りの線は madori_u.html の 11/27 のデータ）と一覧を1枚の画像にする。一覧は文字でもコピーできる
// 置いた物はこの端末に覚えておく（localStorage 'elec_u'・'note_u'）。位置は家具の置き場（furn）の中の m
import * as THREE from 'three';

const FL1 = 0.59, P1129 = new URLSearchParams(location.search).get('plan') === '1129';
const toPlan = (L) => ({ x: L.x * 100 + 477.75, y: L.z * 100 + 409.5 });
// 種類と標準の高さ（床から、cm。一般的な目安。置いた後で 5cm ずつ変えられる）
const TYPES = [
  { id: 'out', name: 'コンセント（2口）', short: 'コンセント', h: 25, col: 0x2b7bd6 },
  { id: 'usb', name: 'コンセント（USB付き）', short: 'USB付き', h: 25, col: 0x16a6c6 },
  { id: 'high', name: 'コンセント（高め：カウンター・机の上）', short: '高めのコンセント', h: 100, col: 0x5a49d6 },
  { id: 'ac', name: 'エアコン用コンセント', short: 'エアコン用', h: 200, col: 0x9b4fc0 },
  { id: 'sw', name: '照明のスイッチ', short: 'スイッチ', h: 110, col: 0xe8792f },
  { id: 'tv', name: 'テレビ・LAN の端子', short: 'TV・LAN', h: 25, col: 0x2e9e5b },
  { id: 'ic', name: 'インターホン（室内の親機）', short: 'インターホン', h: 145, col: 0xc0392b },
];
const TY = Object.fromEntries(TYPES.map((t) => [t.id, t]));
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const LEVELS = [[-0.59, '地面から'], [-0.12, '土間から'], [0, '床から'], [0.24, '畳から'], [3.0, '床から'], [4.05, '床から']];   // 1階の床からの高さ

const load = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || def; } catch (e) { return def; } };
let elec = load('elec_u', []), notes = load('note_u', []);
const vis = load('marks_vis_u', { elec: true, note: true });
const save = () => { try { localStorage.setItem('elec_u', JSON.stringify(elec)); localStorage.setItem('note_u', JSON.stringify(notes)); localStorage.setItem('marks_vis_u', JSON.stringify(vis)); } catch (e) { /* 保存できなくても置ける */ } };
const st = { on: false, tab: 'elec', type: 'out', std: true, sel: null, pending: null, moving: false, msg: '', box: null };
const d = () => window._dbg;
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };

// ---- 部屋の名前：「平面図と3D」（madori_u.html）の部屋のデータ（910mm の目盛り） ----
let PLAN = null;
const COL = { 'LDK': '#fff3d6', '和室': '#dcebcb', '水回り': '#d5e6f7', '収納': '#e8e2d8', '個室': '#f2ede4', '通路': '#efefef', '階段': '#d0d0d0', '書斎': '#f5e0ec', '外': '#d9d9d9', '吹抜': '#f7f7f7', '半吹抜': '#f7f7f7' };
fetch('madori_u.html').then((r) => r.text()).then((t) => { const m = t.match(/const D = (\{[\s\S]*?\});\s*\n/); if (m) PLAN = JSON.parse(m[1]); }).catch(() => {});
function roomAt(fl, x, y) {
  if (fl === 'L') return 'ロフト'; if (fl === 'G') return '外';
  const f = PLAN && PLAN.floors[fl === 2 ? 1 : 0]; if (!f) return '';
  for (const r of f.rooms) for (const [x0, y0, x1, y1] of r.rects) if (x >= x0 * 91 && x <= x1 * 91 && y >= y0 * 91 && y <= y1 * 91) return r.name;
  return x < 0 || y < 0 || x > 955.5 || y > 819 ? '外' : '';
}
const flName = (fl) => (fl === 2 ? '2階' : fl === 'L' ? 'ロフト' : fl === 'G' ? '外' : '1階');
function wallOf(nx, nz) {   // 壁の面が向いている向き → どちら側の壁か
  if (nz > 0.7) return '北の壁'; if (nz < -0.7) return '南の壁'; if (nx > 0.7) return '西の壁'; if (nx < -0.7) return '東の壁'; return '斜めの壁';
}

// ---- 3D の形 ----
const MB = {};
const mat = (c, basic) => MB[c + (basic ? 'b' : '')] || (MB[c + (basic ? 'b' : '')] = basic ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }));
function bx(g, w, h, dd, m, x, y, z) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); o.position.set(x, y, z); g.add(o); return o; }
function plate(t) {   // 正面＝+z、真ん中が置いた高さ
  const T = TY[t] || TYPES[0], g = new THREE.Group(), W = 0.07, H = t === 'ic' ? 0.12 : 0.12, PW = t === 'ic' ? 0.17 : W;
  bx(g, PW + 0.024, H + 0.024, 0.004, mat(T.col, true), 0, 0, 0.002);   // 色の縁（遠くからも分かるように）
  bx(g, PW, H, 0.008, mat(0xf4f4f1), 0, 0, 0.006);
  const dk = mat(0x2a2b2d);
  if (t === 'out' || t === 'high' || t === 'ac') for (const y of [-0.028, 0.028]) for (const x of [-0.008, 0.008]) bx(g, 0.004, 0.012, 0.004, dk, x, y, 0.011);
  if (t === 'usb') { for (const x of [-0.008, 0.008]) bx(g, 0.004, 0.012, 0.004, dk, x, 0.028, 0.011); for (const x of [-0.01, 0.01]) bx(g, 0.012, 0.005, 0.004, dk, x, -0.028, 0.011); }
  if (t === 'sw') bx(g, 0.05, 0.085, 0.006, mat(0xe9e9e4), 0, 0, 0.012);
  if (t === 'tv') for (const y of [-0.028, 0.028]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 16), dk); c.rotation.x = Math.PI / 2; c.position.set(0, y, 0.012); g.add(c); }
  if (t === 'ic') { bx(g, 0.09, 0.06, 0.004, mat(0x10161c), -0.025, 0.015, 0.011); bx(g, 0.035, 0.015, 0.004, mat(0x5a5d61), 0.055, -0.03, 0.011); }
  g.traverse((o) => { o.userData.noAO = true; o.castShadow = false; });
  return g;
}
function textSprite(lines, bg, fg, col, maxW = 0.5) {
  const fs = 34, pad = 14, lh = 44, c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  const w = Math.min(640, Math.ceil(Math.max(...lines.map((l) => x.measureText(l).width))) + pad * 2 + 10);
  c.width = w; c.height = lines.length * lh + pad * 2 - 6;
  x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, c.width, c.height, 12); x.fill();
  if (col) { x.fillStyle = col; x.fillRect(0, 0, 10, c.height); }
  x.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`; x.fillStyle = fg; x.textBaseline = 'top';
  lines.forEach((l, i) => x.fillText(l, pad + 8, pad + i * lh));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  const sw = Math.min(maxW, c.width / 640 * maxW * 1.4); s.scale.set(sw, sw * c.height / c.width, 1); s.renderOrder = 30; s.userData.noAO = true; s.userData.noOcc = true;
  return s;
}
function wrap(text, n) { const out = []; for (const para of String(text).split('\n')) { let s = para; while (s.length > n) { out.push(s.slice(0, n)); s = s.slice(n); } out.push(s); } return out.slice(0, 6); }

let EG = null, NG = null;
function groups() {
  const x = d(); if (!x || !x.furn) return false;
  if (!EG) { EG = new THREE.Group(); EG.name = 'elec'; x.furn.add(EG); NG = new THREE.Group(); NG.name = 'notes'; x.furn.add(NG); rebuild(); }
  return true;
}
const letter = (i) => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(65 + Math.floor(i / 26) - 1) + String.fromCharCode(65 + (i % 26)));
const hTxt = (e) => { const lv = LEVELS.find((l) => Math.abs(l[0] - (e.fy - FL1)) < 0.03); return (lv ? lv[1] : '床から') + e.h + 'cm'; };
function rebuild() {
  if (!EG) return;
  for (const G of [EG, NG]) while (G.children.length) { const o = G.children[0]; G.remove(o); o.traverse((m) => { if (m.material && m.material.map) m.material.map.dispose(); }); }
  elec.forEach((e, i) => {
    const g = plate(e.t); g.position.set(e.x, e.fy + e.h / 100, e.z); g.rotation.y = e.ry;
    g.traverse((o) => { o.userData.markU = e.u; });
    const T = TY[e.t] || TYPES[0], lb = textSprite([`${i + 1}　${T.short}　${e.h}cm`], 'rgba(255,255,255,0.93)', '#222', hex(T.col), 0.42);
    lb.center.set(0.5, 0); lb.position.set(0, 0.1, 0.02); lb.visible = st.on; lb.userData.markLabel = true; lb.userData.markU = e.u; g.add(lb);
    EG.add(g);
  });
  notes.forEach((n, i) => {
    const g = new THREE.Group(); g.position.set(n.x, n.y, n.z);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), mat(0xe03a2f, true)); dot.userData.noteU = n.u; g.add(dot);
    const s = textSprite(wrap(`${letter(i)}　${n.text}`, 14), 'rgba(255,224,92,0.96)', '#2a2200', '#e0a400', 0.85);
    s.center.set(0.5, 0); s.position.set(0, 0.05, 0); s.userData.noteU = n.u; g.add(s);
    NG.add(g);
  });
  EG.visible = vis.elec; NG.visible = vis.note;
  if (st.box) updBox();
  inval();
}

// ---- タップ ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), dn = new THREE.Raycaster();
function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
function mineOf(o) { for (; o; o = o.parent) { if (o.userData.markU != null) return { k: 'e', u: o.userData.markU }; if (o.userData.noteU != null) return { k: 'n', u: o.userData.noteU }; } return null; }
function hitAt(cx, cy) {
  const x = d(), r = x.renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  x.camera.updateMatrixWorld(); ray.setFromCamera(ndc, x.camera); ray.firstHitOnly = false;
  for (const h of ray.intersectObject(x.rig, true)) {
    const o = h.object; if (!visibleChain(o)) continue;
    const mine = mineOf(o); if (mine) return { mine };
    if (!o.isMesh || o.userData.person || o.userData.measure) continue;
    const m = o.material; if (m && (m.name === 'glass' || (m.transparent && m.opacity < 0.3))) continue;
    const nW = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : new THREE.Vector3(0, 1, 0);
    if (nW.dot(ray.ray.direction) > 0) nW.negate();   // 裏から当たったときも手前を向ける
    const inv = new THREE.Matrix4().copy(x.furn.matrixWorld).invert();
    return { p: x.furn.worldToLocal(h.point.clone()), n: nW.clone().transformDirection(inv), pW: h.point.clone(), nW };
  }
  return null;
}
// その点の下の床（高さが分かっている床だけ。カウンターや家具の上は通り抜ける）
function floorOf(pW, nW, pL) {
  const x = d(); dn.set(pW.clone().addScaledVector(nW, 0.05), new THREE.Vector3(0, -1, 0)); dn.far = 6; dn.camera = x.camera;   // 名札（Sprite）に当てるのに要る
  for (const h of dn.intersectObject(x.rig, true)) {
    const o = h.object; if (!o.isMesh || !visibleChain(o) || !h.face) continue;
    const yr = x.furn.worldToLocal(h.point.clone()).y - FL1, lv = LEVELS.find((l) => Math.abs(l[0] - yr) < 0.03);
    if (lv) return FL1 + lv[0];
  }
  const yr = pL.y - FL1; let best = LEVELS[2][0];
  for (const [l] of LEVELS) if (l <= yr + 0.01) best = l;
  return FL1 + best;
}
const flOf = (fy) => { const r = fy - FL1; return r >= 4 ? 'L' : r >= 2.9 ? 2 : r <= -0.5 ? 'G' : 1; };
function camView() {
  const x = d(); return { inside: !!x.inside.on, pos: x.camera.position.toArray(), yaw: x.inside.yaw, pitch: x.inside.pitch, vp: x.inside.vp, tgt: x.orbit ? x.orbit.target.toArray() : null };
}
function goView(v) {
  const x = d(); if (!v) return;
  if (v.inside) { if (!x.inside.on) x.enterInside(); x.camera.position.fromArray(v.pos); x.inside.yaw = v.yaw; x.inside.pitch = v.pitch; }
  else { if (x.inside.on) x.exitInside(); x.camera.position.fromArray(v.pos); if (v.tgt && x.orbit) { x.orbit.target.fromArray(v.tgt); x.orbit.update(); } }
  inval();
}
function tap(cx, cy) {
  if (!groups()) return;
  const h = hitAt(cx, cy); if (!h) return;
  if (h.mine && !st.moving) { st.sel = h.mine; st.tab = h.mine.k === 'e' ? 'elec' : 'note'; st.pending = null; st.msg = ''; selBox(); panel(); return; }
  if (h.mine) return;
  const pl = toPlan(h.p);
  if (st.tab === 'elec' || st.moving) {
    if (Math.abs(h.n.y) > 0.5) { st.msg = '壁をタップしてください（床・天井には置けません）'; panel(); return; }
    const fy = floorOf(h.pW, h.nW, h.p), fl = flOf(fy), nx = h.n.x, nz = h.n.z, L = Math.hypot(nx, nz) || 1;
    const spot = { x: +(h.p.x + nx / L * 0.004).toFixed(3), z: +(h.p.z + nz / L * 0.004).toFixed(3), fy: +fy.toFixed(3), ry: +Math.atan2(nx, nz).toFixed(4), nx: +(nx / L).toFixed(3), nz: +(nz / L).toFixed(3), fl,
      room: roomAt(fl, pl.x + nx / L * 15, pl.y + nz / L * 15), wall: wallOf(nx / L, nz / L) };
    if (st.moving && st.sel && st.sel.k === 'e') {
      const e = elec.find((q) => q.u === st.sel.u);
      if (e) { const keepH = e.h; Object.assign(e, spot); e.h = keepH; }
      st.moving = false; st.msg = '移しました';
    } else {
      const h0 = st.std ? TY[st.type].h : Math.max(5, Math.round((h.p.y - fy) * 100));
      const u = elec.reduce((m, q) => Math.max(m, q.u), 0) + 1;
      elec.push({ u, t: st.type, h: h0, memo: '', ...spot }); st.sel = { k: 'e', u }; st.msg = '';
    }
    save(); rebuild(); selBox(); panel(); return;
  }
  // 付箋：書いてから貼る
  const fl = flOf(floorOf(h.pW, h.nW, h.p));
  st.pending = { x: +(h.p.x + h.n.x * 0.03).toFixed(3), y: +(h.p.y + h.n.y * 0.03).toFixed(3), z: +(h.p.z + h.n.z * 0.03).toFixed(3), fl, room: roomAt(fl, pl.x + h.n.x * 15, pl.y + h.n.z * 15), view: camView() };
  st.sel = null; selBox(); panel();
  setTimeout(() => { const ta = document.getElementById('mknew'); ta && ta.focus(); }, 50);
}

// ---- 選んだ物の枠 ----
function objOf(sel) { const G = sel && (sel.k === 'e' ? EG : NG); if (!G) return null; return G.children.find((g) => g.children.some((c) => (sel.k === 'e' ? c.userData.markU : c.userData.noteU) === sel.u)) || null; }
function selBox() {
  const x = d(); if (st.box) { st.box.parent && st.box.parent.remove(st.box); st.box.geometry.dispose(); st.box = null; }
  const o = objOf(st.sel); if (!o || !x) { inval(); return; }
  st.box = new THREE.BoxHelper(o, 0xff7a2f); st.box.material.depthTest = false; st.box.renderOrder = 999; st.box.raycast = () => {}; x.scene.add(st.box); inval();
}
function updBox() { const o = objOf(st.sel); if (st.box && o) st.box.setFromObject(o); else selBox(); }

// ---- 上の板 ----
const css = `
#mkpanel{position:fixed;left:50%;top:max(40px,calc(env(safe-area-inset-top,0px) + 40px));transform:translateX(-50%);z-index:52;display:none;width:min(560px,94vw);max-height:50vh;overflow-y:auto;background:rgba(28,30,33,.95);color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 20px rgba(0,0,0,.4);font:14px/1.5 "Hiragino Sans","Yu Gothic",sans-serif}
#mkpanel button{padding:7px 11px;border-radius:10px;border:1px solid #555;background:#2c2f33;color:#fff;font-size:14px;margin:3px 4px 0 0}
#mkpanel button.acc{background:#e86a33;border-color:#e86a33;font-weight:700}
#mkpanel button.on{border-color:#ffb27a;color:#ffb27a;background:#3a2a1f}
#mkpanel .sub{color:#b8bcc0;font-size:12.5px}
#mkpanel .chip{padding:4px 9px;font-size:13px}
#mkpanel textarea,#mkpanel input[type=text]{width:100%;box-sizing:border-box;font-size:16px;border-radius:8px;border:1px solid #666;background:#1d1f22;color:#fff;padding:6px 8px;margin-top:4px}
#mkpanel .row{margin-top:6px}
#mkpanel .item{display:flex;gap:6px;align-items:center;padding:2px 0;border-bottom:1px solid #3a3d41}
#mkpanel .item span.t{flex:1}
@media (max-width:520px){#mkpanel{width:96vw;max-height:40vh;padding:8px 9px;font-size:13px;box-sizing:border-box}#mkpanel button{padding:5px 8px;font-size:13px;margin:2px 3px 0 0}#mkpanel .chip{padding:3px 7px;font-size:12.5px}#mkpanel .sub{font-size:12px}}
#marksb{position:fixed;right:12px;bottom:204px;z-index:40;width:52px;height:52px;padding:0;border-radius:50%;border:1px solid var(--line,#555);background:var(--card,rgba(30,32,35,.8));backdrop-filter:blur(6px);color:var(--fg,#fff);font-size:12px;line-height:1.1;user-select:none;-webkit-user-select:none}
#marksb.on{background:var(--accent,#e86a33);color:#fff;border-color:var(--accent,#e86a33)}
#mksheet{position:fixed;inset:0;z-index:70;background:rgba(10,11,12,.92);display:none;overflow:auto;padding:12px;box-sizing:border-box;color:#fff;font:14px/1.5 "Hiragino Sans","Yu Gothic",sans-serif}
#mksheet img{width:100%;max-width:1400px;display:block;margin:8px auto;background:#fff;border-radius:6px}
#mksheet button,#mksheet a{display:inline-block;padding:8px 12px;border-radius:10px;border:1px solid #555;background:#2c2f33;color:#fff;font-size:14px;margin:3px 4px 0 0;text-decoration:none}
`;
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
const pn = document.createElement('div'); pn.id = 'mkpanel'; document.body.append(pn);
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) pn.addEventListener(ev, (e) => e.stopPropagation());
const sheet = document.createElement('div'); sheet.id = 'mksheet'; document.body.append(sheet);
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) sheet.addEventListener(ev, (e) => e.stopPropagation());
const kb = document.createElement('button'); kb.id = 'marksb'; kb.title = 'コンセント・スイッチと付箋'; kb.innerHTML = '電気<br>付箋'; document.body.append(kb);
kb.onclick = () => setOn(!st.on);

function el(tag, html, cls) { const e = document.createElement(tag); if (html != null) e.innerHTML = html; if (cls) e.className = cls; return e; }
function btn(parent, label, f, cls) { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = f; parent.append(b); return b; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function panel() {
  if (!st.on) { pn.style.display = 'none'; return; }
  pn.innerHTML = ''; pn.style.display = 'block';
  const h = el('div'); h.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap';
  const narrow = innerWidth < 520;
  if (!narrow) h.append(el('b', '電気・付箋'));
  btn(h, `${narrow ? '電気' : 'コンセント・スイッチ'}（${elec.length}）`, () => { st.tab = 'elec'; st.pending = null; st.moving = false; panel(); }, st.tab === 'elec' ? 'on' : '');
  btn(h, `付箋（${notes.length}）`, () => { st.tab = 'note'; st.moving = false; panel(); }, st.tab === 'note' ? 'on' : '');
  const sp = el('span'); sp.style.flex = '1'; h.append(sp);
  btn(h, '✕ 終わる', () => setOn(false), 'acc'); pn.append(h);
  if (st.msg) pn.append(el('div', esc(st.msg), 'sub'));
  if (st.tab === 'elec') elecPanel(); else notePanel();
  const f = el('div', null, 'row'); f.style.cssText = 'border-top:1px solid #444;padding-top:6px;margin-top:8px';
  btn(f, '平面図と一覧を出す', () => showSheet());
  btn(f, '一覧を文字でコピー', () => copyText());
  btn(f, vis.elec ? '電気を隠す' : '電気を出す', () => { vis.elec = !vis.elec; save(); rebuild(); panel(); });
  btn(f, vis.note ? '付箋を隠す' : '付箋を出す', () => { vis.note = !vis.note; save(); rebuild(); panel(); });
  pn.append(f);
}
function elecPanel() {
  const e = st.sel && st.sel.k === 'e' && elec.find((q) => q.u === st.sel.u);
  if (e) {
    const i = elec.indexOf(e), T = TY[e.t], b = el('div', null, 'row');
    b.append(el('div', `<b style="color:#ffb27a">${i + 1}　${esc(T.name)}</b>　<span class="sub">${flName(e.fl)}${e.room ? '・' + esc(e.room) : ''}・${e.wall}・${hTxt(e)}</span>`));
    const r = el('div');
    btn(r, '▼ 5cm', () => { e.h = Math.max(5, e.h - 5); save(); rebuild(); panel(); });
    btn(r, '▲ 5cm', () => { e.h = Math.min(260, e.h + 5); save(); rebuild(); panel(); });
    const sel = document.createElement('select'); sel.style.cssText = 'font-size:14px;padding:6px;margin:3px 4px 0 0;border-radius:8px;max-width:100%';
    for (const t of TYPES) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.append(o); }
    sel.value = e.t; sel.onchange = () => { e.t = sel.value; save(); rebuild(); selBox(); panel(); }; r.append(sel);
    btn(r, st.moving ? '移す先の壁をタップ…（やめる）' : '移す', () => { st.moving = !st.moving; panel(); }, st.moving ? 'on' : '');
    btn(r, '消す', () => { elec = elec.filter((q) => q !== e); st.sel = null; st.moving = false; save(); rebuild(); selBox(); panel(); });
    btn(r, '選ぶのをやめる', () => { st.sel = null; st.moving = false; selBox(); panel(); });
    b.append(r);
    const m = document.createElement('input'); m.type = 'text'; m.placeholder = 'メモ（例：テレビの裏・ルーターを置く・3か所から点け消し）'; m.value = e.memo || '';
    m.oninput = () => { e.memo = m.value; save(); }; b.append(m);
    pn.append(b);
    return;
  }
  pn.append(el('div', '置く物を選んで、<b>壁をタップ</b>すると置けます。置いた物をタップすると選べます', 'sub'));
  const r = el('div');
  for (const t of TYPES) {
    const b = btn(r, t.short, () => { st.type = t.id; panel(); }, 'chip' + (st.type === t.id ? ' on' : ''));
    b.style.borderLeft = `6px solid ${hex(t.col)}`;
  }
  pn.append(r);
  const l = el('label', null, 'sub'); l.style.display = 'block'; l.style.marginTop = '4px';
  const c = document.createElement('input'); c.type = 'checkbox'; c.checked = st.std; c.onchange = () => { st.std = c.checked; panel(); };
  l.append(c, ` 標準の高さに置く（${TY[st.type].short}：床から${TY[st.type].h}cm・一般的な目安）。外すとタップした高さ`); pn.append(l);
  if (elec.length) {
    const cnt = {}; for (const q of elec) cnt[q.t] = (cnt[q.t] || 0) + 1;
    pn.append(el('div', '置いた数：' + TYPES.filter((t) => cnt[t.id]).map((t) => `${t.short} ${cnt[t.id]}`).join('・'), 'sub'));
  }
}
function notePanel() {
  if (st.pending) {
    const b = el('div', null, 'row');
    b.append(el('div', `<b style="color:#ffb27a">新しい付箋</b>　<span class="sub">${flName(st.pending.fl)}${st.pending.room ? '・' + esc(st.pending.room) : ''}</span>`));
    const ta = document.createElement('textarea'); ta.id = 'mknew'; ta.rows = 2; ta.placeholder = '例：ここにニッチは作れる？／段差は何cmにする？'; b.append(ta);
    const r = el('div');
    btn(r, '貼る', () => {
      const t = ta.value.trim(); if (!t) { ta.focus(); return; }
      const u = notes.reduce((m, q) => Math.max(m, q.u), 0) + 1;
      notes.push({ u, text: t, ...st.pending }); st.pending = null; st.sel = { k: 'n', u }; save(); rebuild(); selBox(); panel();
    }, 'acc');
    btn(r, 'やめる', () => { st.pending = null; panel(); });
    b.append(r); pn.append(b); return;
  }
  const n = st.sel && st.sel.k === 'n' && notes.find((q) => q.u === st.sel.u);
  if (n) {
    const i = notes.indexOf(n), b = el('div', null, 'row');
    b.append(el('div', `<b style="color:#ffb27a">${letter(i)}</b>　<span class="sub">${flName(n.fl)}${n.room ? '・' + esc(n.room) : ''}</span>`));
    const ta = document.createElement('textarea'); ta.rows = 2; ta.value = n.text; b.append(ta);
    let tm = 0; ta.oninput = () => { n.text = ta.value; save(); clearTimeout(tm); tm = setTimeout(rebuild, 400); };
    const r = el('div');
    btn(r, '貼ったときの見え方に戻る', () => goView(n.view));
    btn(r, '消す', () => { notes = notes.filter((q) => q !== n); st.sel = null; save(); rebuild(); selBox(); panel(); });
    btn(r, '選ぶのをやめる', () => { st.sel = null; selBox(); panel(); });
    b.append(r); pn.append(b);
  } else pn.append(el('div', '気になる所を<b>タップ</b>すると、付箋を書いて貼れます。貼った付箋をタップすると、直す・消すができます', 'sub'));
  if (notes.length) {
    const L = el('div', null, 'row');
    notes.forEach((q, i) => {
      const it = el('div', `<b style="color:#ffd84a">${letter(i)}</b><span class="t">${esc(q.text)} <span class="sub">（${flName(q.fl)}${q.room ? '・' + esc(q.room) : ''}）</span></span>`, 'item');
      btn(it, '見る', () => { st.sel = { k: 'n', u: q.u }; goView(q.view); selBox(); panel(); }, 'chip');
      L.append(it);
    });
    pn.append(L);
  }
}
function setOn(on) {
  st.on = on; kb.classList.toggle('on', on); kb.innerHTML = on ? '電気<br>付箋 中' : '電気<br>付箋';
  if (on) {
    groups();
    if (window._move && window._move.on) window._move.setOn(false);
    if (window._measure && window._measure.on) { const m = document.getElementById('measb'); m && m.click(); }
    window._design && window._design.closePop && window._design.closePop(); window._store && window._store.closePop && window._store.closePop();
    const bar = document.getElementById('bar'), bm = document.getElementById('barmin');
    if (innerWidth < 700 && bar && bm && bar.getBoundingClientRect().height > 0 && !bar.classList.contains('min')) { bm.click(); st.folded = true; }
    const ui = document.getElementById('ui'), hd = document.getElementById('hide');   // スマホ：外から見るときの説明カードもたたむ
    if (innerWidth < 700 && ui && hd && ui.style.display !== 'none' && ui.getBoundingClientRect().height > 0) { hd.click(); st.uiHid = true; }
  } else {
    st.sel = null; st.pending = null; st.moving = false; st.msg = ''; selBox();
    if (st.folded) { st.folded = false; const bar = document.getElementById('bar'), bm = document.getElementById('barmin'); if (bar && bm && bar.classList.contains('min')) bm.click(); }
    if (st.uiHid) { st.uiHid = false; const ui = document.getElementById('ui'), sh = document.getElementById('show'); if (ui && sh && ui.style.display === 'none' && !(window._dbg && window._dbg.inside && window._dbg.inside.on)) sh.click(); }
  }
  if (EG) EG.traverse((o) => { if (o.userData.markLabel) o.visible = on; });
  inval(); panel();
}
document.addEventListener('click', (e) => { if (st.on && e.target && e.target.id === 'measb') setTimeout(() => { if (window._measure && window._measure.on) setOn(false); }, 0); }, true);

// ---- 一覧（文字） ----
function listText() {
  const out = [];
  out.push('【電気（コンセント・スイッチ）の案】');
  if (!elec.length) out.push('（まだありません）');
  for (const fl of [1, 2, 'L', 'G']) {
    const es = elec.map((e, i) => [e, i]).filter(([e]) => e.fl === fl); if (!es.length) continue;
    out.push(flName(fl));
    for (const [e, i] of es) out.push(` ${i + 1}. ${e.room || ''}${e.room ? '・' : ''}${e.wall}　${TY[e.t].name}　${hTxt(e)}${e.memo ? '　（' + e.memo + '）' : ''}`);
  }
  out.push('', '【打合せで聞きたいこと】');
  if (!notes.length) out.push('（まだありません）');
  notes.forEach((n, i) => out.push(`${letter(i)}. ${flName(n.fl)}${n.room ? '・' + n.room : ''}：${n.text}`));
  out.push('', '※高さは一般的な目安で置いたもの。位置は3Dの上で置いた大まかな場所です');
  return out.join('\n');
}
async function copyText() {
  const t = listText();
  try { await navigator.clipboard.writeText(t); st.msg = '一覧をコピーしました（LINE などに貼れます）'; panel(); }
  catch (e) { showSheet(t); }
}

// ---- 平面図と一覧（1枚の画像） ----
function drawSheet() {
  const S = 0.9, M = 91, FW = 955.5 * S, FH = 819 * S, mx = 40, gap = 70, top = 185;
  const W = mx * 2 + FW * 2 + gap;
  const lines = listText().split('\n');
  const H = top + FH + 110 + Math.ceil(lines.length / 2) * 30 + 60;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = (sz, w = 400) => `${w} ${sz}px "Hiragino Sans","Yu Gothic",sans-serif`;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#222'; g.font = F(34, 700); g.fillText('電気（コンセント・スイッチ）の案と、打合せで聞きたいこと', mx, 56);
  const dt = new Date(); g.font = F(18); g.fillStyle = '#666';
  g.fillText(`${dt.getFullYear()}/${dt.getMonth() + 1}/${dt.getDate()}　間取りの線は 11/27 のプランシートを元にした大まかなもの${P1129 ? '（玄関まわりは 11/29 案の3Dで置いた位置）' : ''}。高さは床から（和室は畳から）の目安`, mx, 88);
  // 凡例
  let lx = mx; g.font = F(18);
  for (const t of TYPES) { const n = elec.filter((e) => e.t === t.id).length; g.fillStyle = hex(t.col); g.beginPath(); g.arc(lx + 9, 116, 9, 0, 7); g.fill(); g.fillStyle = '#333'; const s = `${t.short}${n ? ' ' + n : ''}`; g.fillText(s, lx + 24, 122); lx += g.measureText(s).width + 60; }
  g.fillStyle = '#ffd84a'; g.fillRect(lx, 106, 20, 20); g.fillStyle = '#333'; g.fillText('付箋', lx + 26, 122);
  [1, 2].forEach((fl, k) => {
    const ox = mx + k * (FW + gap), oy = top, f = PLAN && PLAN.floors[k];
    g.fillStyle = '#222'; g.font = F(24, 700); g.fillText(fl === 1 ? '1階' : '2階（ロフトの物もここに）', ox, oy - 12);
    g.save(); g.translate(ox, oy);
    if (f) {
      for (const r of f.rooms) { g.fillStyle = COL[r.kind] || '#f4f4f4'; for (const [x0, y0, x1, y1] of r.rects) g.fillRect(x0 * M * S, y0 * M * S, (x1 - x0) * M * S, (y1 - y0) * M * S); }
      g.strokeStyle = '#222'; g.lineCap = 'square';
      for (const [[x0, y0, x1, y1], k2] of f.walls) {
        g.lineWidth = k2 === 'ext' ? 6 : k2 === 'rail' ? 2 : 3; g.setLineDash(k2 === 'rail' ? [6, 5] : []);
        g.beginPath(); g.moveTo(x0 * M * S, y0 * M * S); g.lineTo(x1 * M * S, y1 * M * S); g.stroke();
      }
      g.setLineDash([]); g.fillStyle = '#666'; g.font = F(17); g.textAlign = 'center';
      for (const r of f.rooms) { const [x0, y0, x1, y1] = r.rects.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a)); g.fillText(r.label, (x0 + x1) / 2 * M * S, (y0 + y1) / 2 * M * S + 6); }
      g.textAlign = 'left';
    } else { g.strokeStyle = '#999'; g.strokeRect(0, 0, FW, FH); }
    // 電気（番号）
    g.textAlign = 'center'; g.textBaseline = 'middle';
    elec.forEach((e, i) => {
      if (!((fl === 1 && (e.fl === 1 || e.fl === 'G')) || (fl === 2 && (e.fl === 2 || e.fl === 'L')))) return;
      const p = toPlan(e), X = p.x * S + e.nx * 15, Y = p.y * S + e.nz * 15;
      g.fillStyle = hex(TY[e.t].col); g.beginPath(); g.arc(X, Y, 13, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#fff'; g.font = F(15, 700); g.fillText(String(i + 1), X, Y + 1);
    });
    notes.forEach((n, i) => {
      if (!((fl === 1 && (n.fl === 1 || n.fl === 'G')) || (fl === 2 && (n.fl === 2 || n.fl === 'L')))) return;
      const p = toPlan(n), X = p.x * S, Y = p.y * S;
      g.fillStyle = '#ffd84a'; g.strokeStyle = '#b88a00'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(X - 13, Y - 13, 26, 26, 5); g.fill(); g.stroke();
      g.fillStyle = '#3a2e00'; g.font = F(15, 700); g.fillText(letter(i), X, Y + 1);
    });
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#444'; g.font = F(16); g.fillText('↑ 北', FW - 50, -12);
    g.restore();
  });
  // 一覧（2列）
  g.font = F(18); g.fillStyle = '#222';
  const y0 = top + FH + 60, half = Math.ceil(lines.length / 2), colW = (W - mx * 2) / 2;
  lines.forEach((l, i) => {
    const col = i < half ? 0 : 1, y = y0 + (i % half) * 30;
    g.font = l.startsWith('【') ? F(20, 700) : F(18); g.fillStyle = l.startsWith('※') ? '#777' : '#222';
    let s = l; while (g.measureText(s).width > colW - 20 && s.length > 4) s = s.slice(0, -2);
    g.fillText(s === l ? s : s + '…', mx + col * colW, y);
  });
  return c;
}
function showSheet(textOnly) {
  sheet.innerHTML = '';
  const bar = el('div'); bar.style.cssText = 'position:sticky;top:0;background:rgba(10,11,12,.95);padding-bottom:6px';
  if (!textOnly) {
    const c = drawSheet(), url = c.toDataURL('image/png');
    const a = document.createElement('a'); a.href = url; a.download = 'denki_fusen.png'; a.textContent = '画像を保存'; bar.append(a);
    btn(bar, '一覧を文字でコピー', () => copyText());
    btn(bar, '閉じる', () => { sheet.style.display = 'none'; });
    bar.append(el('div', 'iPhone は画像を長押しでも保存できます。', 'sub'));
    sheet.append(bar);
    const img = document.createElement('img'); img.src = url; img.alt = '電気と付箋の平面図'; sheet.append(img);
  } else {
    btn(bar, '閉じる', () => { sheet.style.display = 'none'; });
    bar.append(el('div', 'コピーできなかったので、下の文字を長押しして選んでください', 'sub')); sheet.append(bar);
    const ta = document.createElement('textarea'); ta.value = textOnly; ta.style.cssText = 'width:100%;height:70vh;font-size:15px'; sheet.append(ta);
  }
  sheet.style.display = 'block';
}

// ---- 置き場・ボタンの位置・VR ----
setInterval(() => {
  if (!EG) groups();
  const x = d(), xr = !!(x && x.renderer.xr.isPresenting); kb.style.display = xr ? 'none' : ''; if (xr && st.on) setOn(false);
  const mvb = document.getElementById('moveb'); if (mvb && mvb.getBoundingClientRect().height > 0) kb.style.bottom = (innerHeight - mvb.getBoundingClientRect().top + 8) + 'px';
}, 500);

window._marks = { setOn, tap, get on() { return st.on; }, elec: () => elec, notes: () => notes, listText, drawSheet, showSheet, TYPES };
