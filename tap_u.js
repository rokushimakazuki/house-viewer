// 押して動かす（12/9 六嶋さん）：中から見ているときも外から見ているときも、3D の物をタップすると動く。
// ・ドア：押すと開く・もう一度で閉まる（開き戸は約90°、引き戸は横へ）。12/5 の改善案（案E6）の室内ドア
// ・テレビ：押すと「映像のオン・オフ」と「大きさ（50〜75インチ）」を選ぶ板が出る
// ・リビングの南の窓：押すと「窓の高さ 2.0／2.2／2.4m」を選ぶ板が出る
// ・コンセント・スイッチの印：押すとその部屋の照明が点く・消える（昼でも点けられる）
// タップの判定は design_u.js（色選び）の中で行い、ここで登録した window._tapHooks を色選びより先に見る
import * as THREE from 'three';

const PLANQ = '1205b', P1205B = PLANQ === '1205b';
const d = () => window._dbg;
const PX = (x) => (x - 477.75) / 100, PZ = (y) => (y - 409.5) / 100;
const FL1 = 0.59, LVY = { 1: 0, 2: 3.0 };
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };

// ---------------- 小さな板（押した所の近くに出す） ----------------
const css = document.createElement('style');
css.textContent = `
#tappop{position:fixed;z-index:70;display:none;background:rgba(28,30,33,.95);color:#fff;border-radius:14px;padding:10px 12px;font-size:14px;line-height:1.4;box-shadow:0 6px 24px rgba(0,0,0,.35);max-width:min(330px,92vw)}
#tappop b{display:block;margin-bottom:6px;font-size:14px}
#tappop .row{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
#tappop button{font:inherit;font-size:15px;border-radius:10px;border:1px solid #666;background:#2c3035;color:#fff;padding:9px 12px;touch-action:manipulation}
#tappop button.on{border-color:#e8792f;color:#ffb27a;font-weight:700}
#tappop .sub{color:#b8bcc0;font-size:12px;margin-top:6px}
#taptoast{position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:70;background:rgba(28,30,33,.9);color:#fff;border-radius:12px;padding:9px 14px;font-size:14px;display:none;pointer-events:none}
`;
document.head.append(css);
const pop = document.createElement('div'); pop.id = 'tappop'; document.body.append(pop);
for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) pop.addEventListener(ev, (e) => e.stopPropagation());
const toastEl = document.createElement('div'); toastEl.id = 'taptoast'; document.body.append(toastEl);
let toastT = 0;
function toast(t) { toastEl.textContent = t; toastEl.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, 1800); }
function closePop() { pop.style.display = 'none'; pop.dataset.k = ''; }
function openPop(e, k, draw) {
  pop.dataset.k = k; pop.innerHTML = ''; draw(pop); pop.style.display = 'block';
  const W = pop.offsetWidth, H = pop.offsetHeight, vw = innerWidth, vh = innerHeight;
  const x = Math.min(vw - W - 8, Math.max(8, (e ? e.clientX : vw / 2) - W / 2));
  let y = (e ? e.clientY : vh / 2) - H - 18; if (y < 8) y = Math.min(vh - H - 8, (e ? e.clientY : vh / 2) + 18);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
function btn(parent, label, on, f) { const b = document.createElement('button'); b.textContent = label; if (on) b.className = 'on'; b.onclick = f; parent.append(b); return b; }
function head(parent, t, sub) { const b = document.createElement('b'); b.textContent = t; parent.append(b); if (sub) { const s = document.createElement('div'); s.className = 'sub'; s.textContent = sub; parent.append(s); } }
// 3D を触り始めたら閉じる（色選びの板と同じ）
setTimeout(function wait() { const x = d(); if (!x) return setTimeout(wait, 300); x.renderer.domElement.addEventListener('pointerdown', closePop); }, 300);

// ---------------- テレビ ----------------
function tvPop(e) {
  const T = window._tv; if (!T) return;
  const draw = (p) => {
    p.innerHTML = '';
    head(p, 'テレビ', T.tvInfo ? T.tvInfo(T.size ? T.size() : 55) : '');
    const r1 = document.createElement('div'); r1.className = 'row'; p.append(r1);
    const on = T.isOn ? T.isOn() : true;
    btn(r1, on ? '映像を消す' : '映像を映す', on, () => { T.setTVOn(!on); draw(p); inval(); });
    const r2 = document.createElement('div'); r2.className = 'row'; p.append(r2);
    for (const n of Object.keys(T.TVS)) btn(r2, n + 'インチ', T.size && +T.size() === +n, () => { T.setTV(+n); draw(p); inval(); });
  };
  openPop(e, 'tv', draw);
}

// ---------------- リビングの南の窓（高さ 3 通り。モデルを読み替える）----------------
function winPop(e) {
  const x = d(); if (!x) return;
  const draw = (p) => {
    p.innerHTML = '';
    head(p, 'リビングの窓（南の掃き出し窓）', '床から窓の上の端までの高さ。押すとその高さの家に切り替わる');
    const r = document.createElement('div'); r.className = 'row'; p.append(r);
    for (const [h, t] of [['20', '2.0m'], ['22', '2.2m'], ['24', '2.4m']]) btn(r, t, x.state.h === h, () => { x.setHeight(h); setTimeout(() => draw(p), 50); });
  };
  openPop(e, 'win', draw);
}
const _v = new THREE.Vector3();
function isLivingWindow(h) {
  const n = h.object.material && h.object.material.name;
  if (!['glass', 'frame', 'shutter'].includes(n)) return false;
  const x = d(); if (!x) return false;
  x.rig.worldToLocal(_v.copy(h.point));
  // 窓（make_house_u1205b.py の「1F リビング 南」）：y=637 の壁、x 645.5〜901.5、1階
  return _v.x > PX(635) && _v.x < PX(912) && Math.abs(_v.z - PZ(637)) < 0.35 && _v.y < FL1 + 2.7 && _v.y > FL1 - 0.1;
}

// ---------------- コンセント・スイッチの印 → その部屋の照明 ----------------
function markOf(o) { for (; o; o = o.parent) if (o.userData && o.userData.markU != null) return o.userData.markU; return null; }
function elecTap(u) {
  const M = window._marks, L = window._light; if (!M || !L || !L.toggleRoomAt) return;
  const q = M.elec().find((v) => v.u === u); if (!q) return;
  // 印は壁の面にある。部屋の内側へ 15cm 入った所で部屋を探す
  const x = (q.x + (q.nx || 0) * 0.15) * 100 + 477.75, y = (q.z + (q.nz || 0) * 0.15) * 100 + 409.5;
  const r = L.toggleRoomAt(q.fl, x, y);
  toast(r ? `${r.name}の照明：${r.on ? 'つけた' : '消した'}` : 'この場所の照明は見つかりませんでした');
  inval();
}

// ---------------- ドア ----------------
// ax：'x'＝x が一定の壁（南北に長い）、'y'＝y が一定の壁（東西に長い）。c・s0・s1：壁の線と開口の両端（平面図の cm）
// 開き戸 hinge：蝶番が s0 側か s1 側か、swing：開く側（+1＝x か y が増える側＝東か南）
// 引き戸 dir：開ける向き（+1＝東か南へ）、side：戸が付いている壁の面（+1＝東か南の面）
// 開口と高さは 3D の家（make_house_u1205b.py の「室内ドアの上の垂れ壁」2.0m）に合わせる。開き方は 12/5 プランシートの記号から
const DOORS = P1205B ? [
  { id: 'ldk', name: 'ホールからLDKへのドア', lv: 1, ax: 'x', c: 227.5, s0: 256, s1: 334, type: 'hinge', hinge: 's0', swing: +1 },   // 12/20：12/4 の図面では蝶番は北（玄関側）。LDK 側へ開く
  { id: 'toilet1', name: '1階トイレのドア', lv: 1, ax: 'x', c: 136.5, s0: 555.1, s1: 627.9, type: 'hinge', hinge: 's1', swing: +1 },
  { id: 'study', name: '書斎のドア', lv: 1, ax: 'y', c: 637, s0: 145.6, s1: 218.4, type: 'hinge', hinge: 's1', swing: +1 },
  { id: 'datsui', name: '脱衣所のドア', lv: 2, ax: 'y', c: 182, s0: 100, s1: 171, type: 'hinge', hinge: 's1', swing: +1 },
  // 12/20：収納(3)は洗面所側の戸をやめて、東の奥を脱衣所から使う小さな収納に（u.html の senmenStorage）。開き方は仮
  { id: 'store3', name: '脱衣所の小さな収納の扉', lv: 2, ax: 'x', c: 92.25, s0: 145, s1: 177, type: 'hinge', hinge: 's0', swing: +1 },
  { id: 'bath', name: '浴室の戸', lv: 2, ax: 'x', c: 182, s0: 101, s1: 175, type: 'hinge', hinge: 's0', swing: +1 },
  // 12/20：トイレの西の小部屋を収納に（u.html の toilet2Storage）。トイレの入口は収納との間の壁（x=273）の東へ
  { id: 'toilet2', name: '2階トイレの引き戸', lv: 2, ax: 'y', c: 273, s0: 278, s1: 350, type: 'slide', dir: +1, side: +1 },
  { id: 'store2a', name: '2階の収納（トイレの西）の引違い戸', lv: 2, ax: 'y', c: 273, s0: 190, s1: 229, type: 'slide', dir: +1, side: +1 },
  { id: 'store2b', name: '2階の収納（トイレの西）の引違い戸', lv: 2, ax: 'y', c: 273, s0: 226, s1: 265, type: 'slide', dir: -1, side: +1, track: 1 },
  { id: 'room2', name: '洋室2の引き戸', lv: 2, ax: 'y', c: 273, s0: 420, s1: 502, type: 'slide', dir: +1, side: +1 },
  { id: 'room1', name: '洋室1の引き戸', lv: 2, ax: 'y', c: 364, s0: 331, s1: 411, type: 'slide', dir: +1, side: -1 },
  { id: 'room3', name: '洋室3の引き戸', lv: 2, ax: 'x', c: 682.5, s0: 277.6, s1: 354.9, type: 'slide', dir: -1, side: -1 },
] : [];
const DH = 1.99, TH = 0.035;   // 戸の高さ（垂れ壁の下 2.0m）・厚さ
const leafMat = new THREE.MeshStandardMaterial({ color: 0xd9c3a0, roughness: 0.55 });
const knobMat = new THREE.MeshStandardMaterial({ color: 0x8c8f93, roughness: 0.3, metalness: 0.7 });
const doorG = new THREE.Group(); doorG.name = 'doors_u';
const byId = {};
function buildDoor(D) {
  const y0 = FL1 + LVY[D.lv];
  const ax = D.ax === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);    // 壁の長さの向き（+）
  const nm = D.ax === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);    // 壁の面の向き（+＝東か南）
  const at = (s, off) => (D.ax === 'x' ? new THREE.Vector3(PX(D.c), y0, PZ(s)) : new THREE.Vector3(PX(s), y0, PZ(D.c))).addScaledVector(nm, off);
  const W = (D.s1 - D.s0) / 100;
  const g = new THREE.Group(); g.userData.doorId = D.id;
  const leaf = (w) => {
    const m = new THREE.Mesh(D.ax === 'x' ? new THREE.BoxGeometry(TH, DH, w) : new THREE.BoxGeometry(w, DH, TH), leafMat);
    m.userData.sync = 'door'; m.castShadow = true; return m;   // 見た目は家のモデルの玄関ドア（材料名 door。雰囲気で色が変わる）。washdoor は収納(1)の扉として furn_u.js が拾ってしまうので使わない
  };
  if (D.type === 'hinge') {
    const a = D.hinge === 's0' ? 1 : -1;   // 蝶番から戸の先へ向かう向き（壁の長さの向きで）
    const pv = new THREE.Group(); pv.position.copy(at(D.hinge === 's0' ? D.s0 + 0.5 : D.s1 - 0.5, D.swing * 0.025));
    const w = W - 0.01, m = leaf(w); m.position.copy(ax.clone().multiplyScalar(a * w / 2)).setY(DH / 2); pv.add(m);
    for (const sd of [-1, 1]) {   // レバーの取っ手（両面）
      const k = new THREE.Mesh(new THREE.BoxGeometry(D.ax === 'x' ? 0.05 : 0.12, 0.02, D.ax === 'x' ? 0.12 : 0.05), knobMat);
      k.position.copy(ax.clone().multiplyScalar(a * (w - 0.09))).addScaledVector(nm, sd * 0.035).setY(1.0); pv.add(k);
    }
    // 開いたときの回し方：戸の向き（ax*a）が、開く側（nm*swing）を向く方へ 90°
    const v = ax.clone().multiplyScalar(a), want = nm.clone().multiplyScalar(D.swing);
    const rot = (t) => new THREE.Vector3(v.x * Math.cos(t) + v.z * Math.sin(t), 0, -v.x * Math.sin(t) + v.z * Math.cos(t));
    D.ang = rot(Math.PI / 2).dot(want) > 0 ? 1.55 : -1.55;
    D.apply = (f) => { pv.rotation.y = D.ang * f; };
    g.add(pv);
  } else {
    const off = D.side * (0.05 + TH / 2 + 0.008 + (D.track || 0) * (TH + 0.006));   // 壁の面の外（アウトセット）。track＝引違いの手前のレール
    const w = W + 0.04, m = leaf(w); const p0 = at((D.s0 + D.s1) / 2, off); m.position.copy(p0).setY(y0 + DH / 2);
    const k = new THREE.Mesh(D.ax === 'x' ? new THREE.BoxGeometry(0.03, 0.3, 0.025) : new THREE.BoxGeometry(0.025, 0.3, 0.03), knobMat);
    m.add(k); k.position.copy(ax.clone().multiplyScalar(-D.dir * (w / 2 - 0.06))).addScaledVector(nm, D.side * 0.025).setY(1.0 - DH / 2);
    g.add(m);
    D.apply = (f) => { m.position.copy(p0).addScaledVector(ax, D.dir * f * (W - 0.06)).setY(y0 + DH / 2); };
  }
  g.traverse((o) => { o.userData.doorId = D.id; o.userData.noOcc = true; });
  D.cur = 0; D.tgt = 0; D.apply(0); D.g = g; doorG.add(g); byId[D.id] = D;
}
let anim = 0;
function step() {
  let more = false;
  for (const D of DOORS) {
    if (D.cur === D.tgt) continue;
    D.cur += Math.sign(D.tgt - D.cur) * 0.06; if (Math.abs(D.tgt - D.cur) < 0.06) D.cur = D.tgt; else more = true;
    D.apply(D.cur * D.cur * (3 - 2 * D.cur));   // 動き始めと終わりをゆっくり
  }
  inval(); anim = more ? requestAnimationFrame(step) : 0;
}
function toggleDoor(id) { const D = byId[id]; if (!D) return; D.tgt = D.tgt ? 0 : 1; if (!anim) anim = requestAnimationFrame(step); }
function setAllDoors(open) { for (const D of DOORS) D.tgt = open ? 1 : 0; if (!anim) anim = requestAnimationFrame(step); }
function doorOf(o) { for (; o; o = o.parent) if (o.userData && o.userData.doorId) return o.userData.doorId; return null; }
if (DOORS.length) {
  (function wait() {
    const x = d(); if (!x || !x.rig) return setTimeout(wait, 300);
    for (const D of DOORS) buildDoor(D);
    x.rig.add(doorG);
    // ドアは案E6 の家の物。ほかの間取り（11/27・12/5 案）を見ているときは出さない
    setInterval(() => { const v = x.state && x.state.v; const on = !v || v.startsWith('U1205B'); if (doorG.visible !== on) { doorG.visible = on; inval(); } }, 500);
  })();
}

// ---------------- 押した物を見分ける（design_u.js の pick から、手前の物から順に呼ばれる）----------------
// ---------------- 和室の北の柱と格子（12/18）：西の柱（和室の入口側）と格子を消す・戻す ----------------
function gatePop(e) {
  const G = window._gate;
  const draw = (p) => {
    p.innerHTML = '';
    head(p, '和室の北の柱と格子', G.off ? '今は、和室の入口側の柱と格子がない状態です（東の柱だけ残っています）' : '和室の入口側（西）の柱と、柱の間の格子を消して、入口を広くした形を見られます');
    const r = document.createElement('div'); r.className = 'row'; p.append(r);
    btn(r, '柱と格子を消す', G.off, () => { G.set(true); draw(p); });
    btn(r, '柱と格子を戻す', !G.off, () => { G.set(false); draw(p); });
    const s = document.createElement('div'); s.className = 'sub'; s.textContent = '柱が建物を支える柱かどうかは、上野さんに確認が必要です'; p.append(s);
  };
  openPop(e, 'gate', draw);
}
// 工務店の図面（12/4）の電気の印（zumen_u.js）
function zumenPop(e, z) {
  openPop(e, 'zumen', (p) => {
    const fl = z.fl === 'L' ? 'ロフト' : z.fl + '階';
    head(p, z.name, `工務店の図面（12/4）・${fl}・${z.room}`);
    const s = document.createElement('div'); s.className = 'sub';
    s.textContent = (z.ceil ? '天井に付く' : `床から ${z.h}cm`) + (z.memo ? '・' + z.memo : '') + '。位置は図面の写真から読んだので 10〜20cm ずれることがあります';
    p.append(s);
    const r = document.createElement('div'); r.className = 'row'; p.append(r);
    btn(r, '図面の電気を隠す', false, () => { closePop(); window._zumen && window._zumen.set(false); });
  });
}
window._tapHooks = window._tapHooks || [];
window._tapHooks.push((h) => {
  const o = h.object;
  if (o.userData && o.userData.zumen) { const z = o.userData.zumen; return (e) => zumenPop(e, z); }
  const id = doorOf(o); if (id) return () => { closePop(); toggleDoor(id); };
  if (o.userData && o.userData.gate && window._gate) return (e) => gatePop(e);
  const n = o.material && o.material.name;
  if (n === 'tv' || (o.parent && o.parent.material && o.parent.material.name === 'tv')) return (e) => tvPop(e);
  if (isLivingWindow(h)) return (e) => winPop(e);
  const u = markOf(o); if (u != null) return () => { closePop(); elecTap(u); };
  return null;
});

window._tap = { DOORS, toggleDoor, setAllDoors, closePop, tvPop, winPop };
