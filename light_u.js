// 照明計画（11/28）。11/27 プランシートの部屋ごとに、照明器具の案（たたき台）を置き、夜に点ける。
// 位置は平面図の cm（原点＝建物の北西の角、x＝東、y＝南）。天井の高さは 3D の家から測る（吹抜け・折り上げ・2階）。
// 器具の明るさ（lm）は一般的な製品の目安で、まだ何も決まっていない【推測】。照明計画を話すための材料。
// 重さ対策：本物の光（PointLight）は 12 個だけ。見ている所に近い部屋から順に割り当てる。ほかの部屋は器具の光と床の光の広がりだけ
import * as THREE from 'three';

const PX = (x) => (x - 477.75) / 100, PZ = (y) => (y - 409.5) / 100;
const FL1 = 0.59, FL2 = 3.0;
const POOL = 12;

// ---- 器具の種類（明るさは一般的な目安）----
const TYPES = {
  dl:   { name: 'ダウンライト', lm: 600, r: 0.055 },
  dlh:  { name: 'ダウンライト（高天井用）', lm: 900, r: 0.07 },
  ceil: { name: 'シーリングライト', lm: 3300, r: 0.26 },
  pend: { name: 'ペンダント', lm: 450, r: 0.14 },
  cove: { name: '間接照明（ライン）', lm: 1000 },
  bra:  { name: 'ブラケット（壁付け）', lm: 400 },
  foot: { name: '足元灯', lm: 40 },
  pole: { name: '外の足元灯（ポール）', lm: 150 },
  ub:   { name: '浴室灯（ユニットバスに付く）', lm: 700 },
  rail: { name: 'ダクトレール＋スポット', lm: 450 },   // lm はスポット1灯あたり
};
// ---- 部屋（面積を出すための長方形、cm）。area は暮らしの動きの「場所」と同じ名前。jo は居室の畳数（目安を出す）----
const ROOMS = [
  { id: 'porch', name: 'ポーチ', fl: 1, r: [[0, 0, 150, 125]], area: '外' },
  { id: 'genkan', name: '玄関', fl: 1, r: [[0, 125, 182, 250]], area: '玄関' },
  { id: 'shoecl', name: 'シューズクローク', fl: 1, r: [[182, 0, 318.5, 225]], area: 'シューズクローク' },
  { id: 'hall', name: 'ホール・手洗い', fl: 1, r: [[0, 250, 227.5, 380], [0, 380, 90, 445], [120, 380, 227.5, 640]], area: 'ホール' },
  { id: 'toil1', name: '1階トイレ', fl: 1, r: [[0, 450, 120, 545]], area: '1階トイレ' },
  { id: 'shosai', name: '書斎', fl: 1, r: [[0, 640, 227.5, 819]], area: '書斎', jo: 2.5 },
  { id: 'stair', name: '階段', fl: 1, r: [[227.5, 364, 318.5, 549]], area: '階段' },
  { id: 'washitsu', name: '和室', fl: 1, r: [[318.5, 364, 591.5, 637]], area: '和室', jo: 4.5 },
  { id: 'kitchen', name: 'キッチン', fl: 1, r: [[591.5, 0, 955.5, 260]], area: 'LDK', grp: 'LDK' },
  { id: 'dining', name: 'ダイニング', fl: 1, r: [[318.5, 0, 591.5, 260]], area: 'LDK', grp: 'LDK' },
  { id: 'ldkmid', name: 'LDK の中ほど・入口', fl: 1, r: [[227.5, 250, 955.5, 364]], area: 'LDK', grp: 'LDK' },
  { id: 'living', name: 'リビング（吹抜け）', fl: 1, r: [[591.5, 364, 955.5, 637]], area: 'LDK', grp: 'LDK' },
  { id: 'senmen', name: '洗面所', fl: 2, r: [[0, 181, 135, 362]], area: '洗面所' },
  { id: 'datsui', name: '脱衣所', fl: 2, r: [[86, 0, 185, 181]], area: '脱衣所' },
  { id: 'bath', name: '浴室', fl: 2, r: [[185, 0, 415, 194]], area: '浴室' },
  { id: 'toil2', name: '2階トイレ', fl: 2, r: [[278, 187, 409.5, 268]], area: '2階トイレ' },   // 12/20：西の小部屋は収納に
  { id: 'corr', name: '2階の廊下', fl: 2, r: [[135, 285, 682.5, 364]], area: '2階の廊下' },
  { id: 'yo2', name: '洋室2', fl: 2, r: [[409.5, 0, 682.5, 273]], area: '洋室2', jo: 4.5 },
  { id: 'yo3', name: '洋室3（寝室）', fl: 2, r: [[682.5, 0, 955.5, 364]], area: '洋室3', jo: 6 },
  { id: 'yo1', name: '洋室1', fl: 2, r: [[318.5, 364, 591.5, 637]], area: '洋室1', jo: 4.5 },
  { id: 'laundry', name: 'ランドリー', fl: 2, r: [[0, 375, 135, 630]], area: 'ランドリー' },
  { id: 'wic', name: 'WIC', fl: 2, r: [[0, 637, 273, 819]], area: 'WIC' },
  { id: 'out', name: '外（アプローチ・自転車置き場）', fl: 0, r: [], area: '外' },
];
const PLANQ = '1205b', P1205 = PLANQ === '1205' || PLANQ === '1205b', P1205B = PLANQ === '1205b';   // 上野さんの 12/5 案（?plan=1205）
if (P1205) {
  const R = (id) => ROOMS.find((r) => r.id === id);
  R('porch').r = [[0, 0, 227.5, 136.5]]; R('genkan').r = [[0, 136.5, 227.5, 218]];
  Object.assign(R('shoecl'), { name: '家族用シューズクローク', r: [[0, 218, 90, 306], [90, 262, 113, 306], [0, 306, 136.5, 455]] });
  Object.assign(R('hall'), { name: 'ホール', r: [[90, 218, 227.5, 262], [113, 262, 227.5, 306], [136.5, 306, 227.5, 640]] });
  R('toil1').r = [[0, 546, 136.5, 637]];
  ROOMS.splice(ROOMS.indexOf(R('toil1')), 0, { id: 'tearai', name: '手洗い', fl: 1, r: [[0, 455, 136.5, 546]], area: '手洗い' });
}
if (P1205B) {   // 12/5 の改善案＝案E6（12/8。中身は E5 と同じ）：玄関土間 215×106＋ドア正面の奥、SC は y295.75〜546、手洗いは SC の南東の角
  const R = (id) => ROOMS.find((r) => r.id === id);
  R('genkan').r = [[0, 136.5, 136.5, 296]];   // 案E6：土間は西側だけ
  R('shoecl').r = [[0, 296, 136.5, 500], [0, 500, 81.5, 546]];
  R('tearai').r = [[81.5, 500, 136.5, 546]]; R('tearai').name = '手洗い（SC の框ぎわ）';
  R('hall').r = [[136.5, 136.5, 227.5, 640]];   // 案E6：玄関ドアの東まで床
}
const LDK_JO = 20.59;   // プランシートの LDK の畳数
// ---- 器具の案（たたき台）：[部屋, 種類, x, y, その他] ----
// h＝床からの高さ（ペンダント・壁付け・足元灯・間接照明）、x2/y2＝ライン照明の終わり、sensor＝人感センサー向き、note＝メモ
const FIX = [
  ['porch', 'dl', 80, 60, { lm: 400, sensor: 1, note: '軒天に。人感センサー付き' }],
  ['genkan', 'dl', 90, 160, { sensor: 1 }], ['genkan', 'dl', 90, 222, {}],
  ['shoecl', 'dl', 250, 110, { sensor: 1 }],
  ['hall', 'dl', 110, 300, {}], ['hall', 'dl', 175, 430, {}], ['hall', 'dl', 180, 570, {}], ['hall', 'dl', 45, 412, { lm: 500, note: '手洗いの上' }],
  ['toil1', 'dl', 62, 498, { sensor: 1 }],
  ['shosai', 'dl', 70, 730, {}], ['shosai', 'dl', 165, 730, {}],
  ['stair', 'bra', 315, 470, { h: 2.0, note: '階段の東の壁' }], ['stair', 'foot', 234.5, 420, { h: 0.86, note: '段の上から約30cm' }], ['stair', 'foot', 234.5, 520, { h: 1.61, note: '段の上から約30cm' }],
  ['stair', 'dl', 225, 505, { fl: 2, lm: 700, note: '2階の天井（吹抜けの上）' }],
  ['washitsu', 'cove', 375, 425, { x2: 535, y2: 585, rect: 1, h: 'ceil', lm: 1400, note: '折り上げ天井のまわり' }], ['washitsu', 'dl', 455, 505, { lm: 800, note: '折り上げの中央' }],
  ['kitchen', 'dl', 640, 110, {}], ['kitchen', 'dl', 760, 110, {}], ['kitchen', 'dl', 880, 110, {}],
  ['kitchen', 'dl', 690, 205, { note: 'アイランドの手元' }], ['kitchen', 'dl', 820, 205, { note: 'アイランドの手元' }],
  ['dining', 'pend', 450, 208, { h: 1.7 }], ['dining', 'pend', 510, 208, { h: 1.7 }], ['dining', 'pend', 570, 208, { h: 1.7 }],
  ['dining', 'dl', 360, 90, {}],
  ['ldkmid', 'dl', 275, 310, {}], ['ldkmid', 'dl', 420, 312, {}], ['ldkmid', 'dl', 700, 312, {}], ['ldkmid', 'dl', 860, 312, {}],
  ['ldkmid', 'cove', 595, 362, { x2: 835, y2: 362, h: 'ceil', lm: 850, note: '図面の「ダウンシーリング150 リビング側 間接照明」【推測】吹抜け側の天井を照らす。東の端はエアコンの下なので外した' }],
  ['living', 'dlh', 660, 440, {}], ['living', 'dlh', 660, 570, {}], ['living', 'dlh', 880, 440, {}], ['living', 'dlh', 880, 570, {}],
  ['living', 'cove', 942, 400, { x2: 942, y2: 600, h: 2.48, lm: 800, note: '図面の「ふかし壁 ゲームニッチ 上部 間接照明検討」' }],
  ['senmen', 'dl', 70, 235, { lm: 500 }], ['senmen', 'dl', 70, 335, { lm: 500 }], ['senmen', 'bra', 6, 315, { h: 1.9, note: '洗面台の鏡の上（洗面台に付くことが多い）' }],
  ['datsui', 'dl', 135, 90, {}],
  ['bath', 'ub', 300, 12, { h: 2.0 }],
  ['toil2', 'dl', 325, 243, { sensor: 1 }],
  ['corr', 'dl', 230, 325, {}], ['corr', 'dl', 420, 325, {}], ['corr', 'dl', 600, 325, {}],
  ['corr', 'foot', 640, 288, { h: 0.3, note: '寝室〜トイレの夜の足元' }], ['corr', 'foot', 380, 288, { h: 0.3 }],
  ['yo2', 'ceil', 546, 137, {}], ['yo1', 'ceil', 455, 500, {}],
  ['yo3', 'ceil', 819, 182, { lm: 3800, note: '調光できるもの' }], ['yo3', 'foot', 690, 340, { h: 0.3, note: '入口の足元' }],
  ['laundry', 'dl', 65, 440, {}], ['laundry', 'dl', 65, 570, {}],
  ['wic', 'dl', 90, 700, { lm: 500, sensor: 1 }], ['wic', 'dl', 200, 760, { lm: 500 }],
  ['out', 'pole', 55, -45, { h: 0.6 }], ['out', 'pole', 120, -95, { h: 0.6 }],
  ['out', 'bra', 470, -3, { h: 1.9, sensor: 1, note: '自転車置き場の壁' }],
];
if (P1205) {   // 12/5 案の玄関まわりの器具（たたき台）
  const keep = FIX.filter((f) => !['porch', 'genkan', 'shoecl', 'hall', 'toil1'].includes(f[0]));
  FIX.length = 0;
  FIX.push(['porch', 'dl', 110, 60, { lm: 400, sensor: 1, note: '軒天に。人感センサー付き' }], ['genkan', 'dl', P1205B ? 72 : 110, P1205B ? 215 : 177, { sensor: 1 }],
    ['shoecl', 'dl', 68, P1205B ? 340 : 300, { sensor: 1 }], ['shoecl', 'dl', P1205B ? 90 : 68, P1205B ? 440 : 410, {}],
    ['hall', 'dl', 182, 290, {}], ...(P1205B ? [['hall', 'dl', 182, 190, { note: '案E6：玄関ドアの横に広がったホール' }]] : []), ['hall', 'dl', 182, 430, {}], ['hall', 'dl', 180, 570, {}],
    ['tearai', 'dl', P1205B ? 109 : 59, P1205B ? 518 : 498, { lm: 500, note: '手洗いの上' }], ['toil1', 'dl', 62, 591, { sensor: 1 }], ...keep);
}
const COLORS = { 2700: { name: '電球色（2700K）', c: 0xffc98f }, 3500: { name: '温白色（3500K）', c: 0xffe2bf }, 5000: { name: '昼白色（5000K）', c: 0xfff6ec } };

let S = null;
function floorY(fl) { return fl === 2 ? FL1 + FL2 : fl === 1 ? FL1 : 0; }
function roomOf(id) { return ROOMS.find((r) => r.id === id); }
function areaM2(r) { return r.r.reduce((s, [a, b, c, d]) => s + (c - a) * (d - b) / 1e4, 0); }
// 居室の明るさの目安：日本照明工業会のシーリングライトの適用畳数の下限（4.5畳 2,200lm・6畳 2,700lm、以後 2畳ごとに +600lm）
const need = (jo) => jo < 4.5 ? Math.round(2200 * jo / 4.5 / 100) * 100 : jo <= 4.5 ? 2200 : 2700 + (jo - 6) * 300;   // 4.5畳より狭い部屋は広さの割合で縮めた【推測】

// ---- 部屋ごとに器具の種類を選べる（12/5）。どれも一般的な置き方の例で、まだ何も決まっていない【推測】 ----
// fix() が返すのは FIX と同じ形の行。ダイニングはテーブルの上に来るように、今のテーブルの位置から決める
const joOf = (id) => roomOf(id).jo || areaM2(roomOf(id)) / 1.62;
function ceilOne(id, o) { const [a, b, c, e] = roomOf(id).r[0]; return [id, 'ceil', (a + c) / 2, (b + e) / 2, { lm: Math.max(2200, Math.ceil(need(joOf(id)) / 100) * 100), ...o }]; }
function dlGrid(id, o) {   // ダウンライトを部屋に均等に（1.8㎡に1灯くらい）
  const [a, b, c, e] = roomOf(id).r[0], w = c - a, h = e - b, n = Math.max(2, Math.round(w * h / 1e4 / 1.8));
  const cols = Math.max(1, Math.round(Math.sqrt(n * w / h))), rows = Math.ceil(n / cols), out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push([id, 'dl', a + w * (i + 0.5) / cols, b + h * (j + 0.5) / rows, { ...o }]);
  return out;
}
function tableAt() {   // ダイニングテーブル（家具を動かすで動かせる）の真ん中と長い向き
  const d = window._dbg; let t = null;
  d && d.furn && d.furn.traverse((o) => { if (!t && o.userData && o.userData.moveId === 'dtable') t = o; });
  if (!t || !t.visible) return { x: 501.5, y: 212.5, ax: 1, ay: 0 };
  return { x: t.position.x * 100 + 477.75, y: t.position.z * 100 + 409.5, ax: Math.cos(t.rotation.y), ay: -Math.sin(t.rotation.y) };
}
const along = (T, s) => [T.x + T.ax * s, T.y + T.ay * s];
const DINING_DL = ['dining', 'dl', 360, 90, { note: 'カップボード寄りの通路' }];
const VARS = {
  dining: [
    { id: 'pend3', name: 'ペンダント3灯（今の案）', fix: (T) => [-60, 0, 60].map((s) => ['dining', 'pend', ...along(T, s), { h: 1.7 }]).concat([DINING_DL]) },
    { id: 'pend2', name: 'ペンダント2灯', fix: (T) => [-35, 35].map((s) => ['dining', 'pend', ...along(T, s), { h: 1.7, lm: 600 }]).concat([DINING_DL]) },
    { id: 'pend1', name: '大きめのペンダント1灯', fix: (T) => [['dining', 'pend', T.x, T.y, { h: 1.65, r: 0.24, lm: 1200 }], DINING_DL] },
    { id: 'rail', name: 'ダクトレール＋スポット3灯', fix: (T) => [['dining', 'rail', ...along(T, -80), { x2: along(T, 80)[0], y2: along(T, 80)[1], n: 3, note: 'スポットの数・向きはあとで変えられる' }], DINING_DL] },
    { id: 'dl', name: 'ダウンライトだけ', fix: () => dlGrid('dining') },
    { id: 'ceil', name: 'シーリングライト1灯', fix: () => [ceilOne('dining')] },
  ],
  kitchen: [
    { id: 'base', name: 'ダウンライト5灯（今の案）' },
    { id: 'pend', name: 'アイランドの上にペンダント2灯', fix: () => [['kitchen', 'dl', 640, 110, {}], ['kitchen', 'dl', 760, 110, {}], ['kitchen', 'dl', 880, 110, {}],
      ['kitchen', 'pend', 690, 205, { h: 1.8, lm: 500, note: 'アイランドの上（天板から約90cm）' }], ['kitchen', 'pend', 820, 205, { h: 1.8, lm: 500 }]] },
    { id: 'rail', name: 'アイランドの上にダクトレール', fix: () => [['kitchen', 'dl', 640, 110, {}], ['kitchen', 'dl', 760, 110, {}], ['kitchen', 'dl', 880, 110, {}],
      ['kitchen', 'rail', 625, 205, { x2: 855, y2: 205, n: 4, note: 'アイランドの上' }]] },
  ],
  living: [
    { id: 'base', name: '高天井用ダウンライト4灯（今の案）' },
    { id: 'fanlight', name: 'シーリングファンに照明を付ける', fix: () => [['living', 'ceil', FAN.x, FAN.y, { fan: 1, r: 0.17, lm: 4000, note: 'ファンの下に付く照明。高い所の器具の交換は要相談【推測】' }],
      ['living', 'dlh', 660, 440, {}], ['living', 'dlh', 880, 570, {}], LIVING_COVE] },
    { id: 'rail', name: 'ダクトレール＋スポット', fix: () => [['living', 'rail', 640, 420, { x2: 905, y2: 420, n: 5, lm: 2500, note: 'ファンの北。向きを変えて壁や天井を照らす' }], LIVING_COVE] },
  ],
  washitsu: [
    { id: 'base', name: '間接照明＋ダウンライト（今の案）' },
    { id: 'ceil', name: '和風のシーリング1灯', fix: () => [ceilOne('washitsu')] },
    { id: 'pend', name: '和風のペンダント1灯', fix: () => [['washitsu', 'pend', 455, 500.5, { h: 1.9, r: 0.22, lm: 2600, note: '畳から約1.65m' }]] },
    { id: 'dl', name: 'ダウンライトだけ', fix: () => dlGrid('washitsu') },
  ],
  shosai: [
    { id: 'base', name: 'ダウンライト2灯（今の案）' },
    { id: 'ceil', name: 'シーリングライト1灯', fix: () => [ceilOne('shosai')] },
  ],
};
// シーリングファン（12/5）：リビングの吹抜けの真ん中（ソファとテレビの間の上）。羽根5枚・直径132cm・照明なし（照明は上の案で選ぶ）
// 羽根の高さは床から3.0m（天井が低いときは天井の30cm下）。羽根は床から2.3m以上が目安と言われる【推測】
const FAN = { x: 773.5, y: 500.5, r: 0.66, n: 5, h: 3.0 };
const fanBlade = (cy, fy) => fy + Math.min(FAN.h, cy - fy - 0.3);
const LIVING_COVE = ['living', 'cove', 942, 400, { x2: 942, y2: 600, h: 2.48, lm: 800, note: '図面の「ふかし壁 ゲームニッチ 上部 間接照明検討」' }];
for (const id of ['yo1', 'yo2', 'yo3']) {
  const foot = id === 'yo3' ? [['yo3', 'foot', 690, 340, { h: 0.3, note: '入口の足元' }]] : [];
  const [a, b, c, e] = roomOf(id).r[0], cy = (b + e) / 2;
  VARS[id] = [
    { id: 'base', name: 'シーリングライト（今の案）' },
    { id: 'dl', name: 'ダウンライトだけ', fix: () => dlGrid(id).concat(foot) },
    { id: 'rail', name: 'ダクトレール＋スポット', fix: () => [[id, 'rail', a + 50, cy, { x2: c - 50, y2: cy, n: 3 }]].concat(foot) },
  ];
}
const varOf = (id) => { const L = VARS[id]; if (!L) return null; return L.find((v) => v.id === (S && S.var[id])) || L[0]; };
function fixList() {   // FIX のうち、種類を選び直した部屋だけ差し替える
  const out = [], done = new Set(), T = tableAt();
  for (const f of FIX) {
    const v = varOf(f[0]);
    if (!v || !v.fix) { out.push(f); continue; }
    if (done.has(f[0])) continue; done.add(f[0]);
    out.push(...v.fix(T));
  }
  return out;
}

// 天井の高さを 3D の家から測る（真上に線を飛ばして、最初に当たった天井）
function houseMeshes(d) {
  const list = [], OK = new Set(['ceiling', 'oriage', 'woodceil', 'soffit']);
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  d.rig.traverse((o) => { if (o.isMesh && o.material && OK.has(o.material.name) && vis(o)) list.push(o); });
  return list;
}
function probeCeil(d, list, x, y, fy) {
  const ray = new THREE.Raycaster(), o = d.rig.localToWorld(new THREE.Vector3(PX(x), fy + 1.0, PZ(y)));
  ray.set(o, new THREE.Vector3(0, 1, 0).transformDirection(d.rig.matrixWorld)); ray.far = 5;
  const h = ray.intersectObjects(list, false)[0];
  return h ? d.rig.worldToLocal(h.point.clone()).y : fy + 2.4;
}

// 床の高さ（光の広がりを床の上に出すため。和室の小上がりなどで高さが変わる）
function floorMeshes(d) {
  const list = [], OK = new Set(['floor', 'tatami', 'tile', 'tread', 'rug']);
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  d.rig.traverse((o) => { if (o.isMesh && o.material && OK.has(o.material.name) && vis(o)) list.push(o); });
  return list;
}
function probeFloor(d, list, x, y, fy) {
  const ray = new THREE.Raycaster(), o = d.rig.localToWorld(new THREE.Vector3(PX(x), fy + 0.6, PZ(y)));
  ray.set(o, new THREE.Vector3(0, -1, 0).transformDirection(d.rig.matrixWorld)); ray.far = 1.0;
  const h = ray.intersectObjects(list, false)[0];
  return h ? d.rig.worldToLocal(h.point.clone()).y : fy;
}
function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t;
}

function build() {
  const d = window._dbg; if (!d || !d.rig || !d.ext || !d.ext.setNight) return false;
  const list = houseMeshes(d); if (!list.length) return false;   // 家のモデルがまだ読み込まれていない
  const root = new THREE.Group(); root.name = 'lightplan'; d.rig.add(root);
  const fixG = new THREE.Group(), glowG = new THREE.Group(), poolG = new THREE.Group(), markG = new THREE.Group(); root.add(fixG, glowG, poolG, markG); glowG.visible = false; poolG.visible = false; markG.visible = false;
  const markMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, depthWrite: false, transparent: true, opacity: 0.95 });
  const matOff = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 });
  const matOn = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2bf, emissiveIntensity: 2.2, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 });
  const tex = glowTex();
  const glowMat = new THREE.MeshBasicMaterial({ map: tex, color: 0xffe2bf, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = []; for (let i = 0; i < POOL; i++) { const l = new THREE.PointLight(0xffe2bf, 0, 0, 2); poolG.add(l); pool.push(l); }
  let vr = {}; try { vr = JSON.parse(localStorage.getItem('light_var_u') || '{}') || {}; } catch (e) { /* 読めなければ今の案 */ }
  S = { d, root, fixG, glowG, poolG, markG, markMat, pool, matOn, matOff, dark, glowMat, list, fx: [], on: false, K: 3500, mode: 'all', pick: {}, occ: null, glow: true, assignT: 0, var: vr };
  for (const r of ROOMS) S.pick[r.id] = true;
  placeAll();
  // 夜にする（自動・手動）と連動
  const orig = d.ext.setNight; d.ext.setNight = (on) => { orig(on); if (S.tapPick) { S.tapPick = false; S.mode = 'all'; } setOn(on); };   // スイッチを押して選んだ部屋は、昼夜を切り替えたら元の点け方に戻す
  setOn(d.ext.isNight());
  // 吹抜け・窓の高さを変えると天井が変わるので測り直す
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-f],[data-h],[data-v]')) setTimeout(placeAll, 1500); });
  setInterval(() => { floorMarks(); if (S.on) assign(); }, 250);
  setInterval(() => { if (tableKey() !== S.tableK) placeAll(); }, 1000);   // ダイニングテーブルを動かしたら、ダイニングの照明もテーブルの上へ
  addButtons();
  return true;
}
// シーリングファン：天井を測って、羽根の高さを決める（吹抜けの高さを変えると付け直す）。光は出さないので S.fx には入れない
function addFan() {
  const d = S.d, fy = floorY(1), cy = probeCeil(d, S.list, FAN.x, FAN.y, fy), blade = fanBlade(cy, fy), top = cy - blade;
  const g = new THREE.Group(); g.name = 'ceilingfan'; g.position.set(PX(FAN.x), blade, PZ(FAN.y));
  const blk = S.fanBlk || (S.fanBlk = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.45, metalness: 0.3 }));
  const wood = S.fanWood || (S.fanWood = new THREE.MeshStandardMaterial({ color: 0x5e3f2b, roughness: 0.6 }));
  const cyl = (r0, r1, h, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 24), blk); o.position.y = y; g.add(o); };
  cyl(0.075, 0.06, 0.06, top - 0.03);                               // 天井のカバー
  if (top - 0.17 > 0.01) cyl(0.013, 0.013, top - 0.17, (top + 0.05) / 2);   // パイプ
  cyl(0.11, 0.13, 0.12, 0.05);                                       // モーター
  cyl(0.09, 0.05, 0.06, -0.04);                                      // 下のカバー
  for (let i = 0; i < FAN.n; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i / FAN.n * Math.PI * 2; g.add(arm);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.03), blk); br.position.set(0.16, 0.0, 0); arm.add(br);
    const bl = new THREE.Mesh(new THREE.BoxGeometry(FAN.r - 0.19, 0.012, 0.13), wood); bl.position.set((FAN.r + 0.19) / 2, 0.005, 0); bl.rotation.x = 0.15; arm.add(bl);
  }
  g.traverse((o) => { if (o.isMesh) { o.userData.noOcc = true; o.castShadow = false; } });
  S.fixG.add(g);
  // 床の印：羽根の回る範囲
  const m = new THREE.Mesh(new THREE.RingGeometry(FAN.r - 0.03, FAN.r, 64), S.markMat); m.rotation.x = -Math.PI / 2;
  m.position.set(PX(FAN.x), probeFloor(d, S.floors, FAN.x, FAN.y, fy) + 0.023, PZ(FAN.y)); m.renderOrder = 6; S.markG.add(m);
  S.fan = { blade: blade - fy, ceil: cy - fy };
}
function tableKey() { const T = tableAt(); return [T.x, T.y, T.ax].map((v) => Math.round(v * 10)).join(','); }
function setVar(id, v) {
  S.var[id] = v; try { localStorage.setItem('light_var_u', JSON.stringify(S.var)); } catch (e) { /* 保存できなくても見られる */ }
  placeAll(); refreshBox(); S.d.ext.invalidate && S.d.ext.invalidate();
}

// 器具を置く（天井の高さは測った値）
function placeAll() {
  const d = S.d; S.list = houseMeshes(d); S.floors = floorMeshes(d);
  for (const g of [S.fixG, S.glowG, S.markG]) while (g.children.length) { const o = g.children[0]; g.remove(o); o.traverse((m) => m.geometry && m.geometry.dispose()); }
  S.fx = []; S.tableK = tableKey();
  for (const [rid, type, x, y, o] of fixList()) {
    const room = roomOf(rid), T = TYPES[type], fl = o.fl || room.fl, fy = floorY(fl);
    const cy = probeCeil(d, S.list, x, y, fy), gy = probeFloor(d, S.floors, x, y, fy) + 0.015;   // 天井と床の高さ
    const lm = o.lm || (type === 'rail' ? (o.n || 3) * T.lm : T.lm), f = { rid, type, x, y, fl, lm, o, meshes: [], glows: [] };
    const P = (xx, yy, hh) => new THREE.Vector3(PX(xx), hh, PZ(yy));
    let src;   // 光の出る位置
    if (type === 'dl' || type === 'dlh' || type === 'ceil') {
      const r = o.r || T.r, th = type === 'ceil' ? 0.08 : 0.012, top = o.fan ? fanBlade(cy, fy) - 0.07 : cy;   // fan：ファンのモーターの下
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * (type === 'ceil' ? 0.9 : 1), th, 24), S.matOff); m.position.copy(P(x, y, top - th / 2 - 0.002)); S.fixG.add(m); f.meshes.push(m);
      src = P(x, y, top - 0.05);
      const fh = cy - fy, rad = type === 'ceil' ? 1.6 : Math.min(1.4, fh * (type === 'dlh' ? 0.35 : 0.5));
      f.glows.push(glowAt(P(x, y, gy), rad * 2, rad * 2, Math.min(0.55, lm / 1400)));
    } else if (type === 'pend') {
      const hh = fy + o.h;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, cy - hh, 6), S.dark); cord.position.copy(P(x, y, (cy + hh) / 2)); S.fixG.add(cord);
      const r = o.r || T.r, sh = new THREE.Mesh(new THREE.ConeGeometry(r, Math.max(0.2, r * 0.9), 24, 1, true), S.matOff); sh.position.copy(P(x, y, hh + Math.max(0.2, r * 0.9) / 2 - 0.02)); S.fixG.add(sh); f.meshes.push(sh);
      src = P(x, y, hh); f.glows.push(glowAt(P(x, y, gy), 1.4 + r * 2, 1.4 + r * 2, 0.35));
    } else if (type === 'rail') {   // 天井のダクトレールに、下を向いたスポット
      const x2 = o.x2, y2 = o.y2, A = P(x, y, cy - 0.012), B = P(x2, y2, cy - 0.012), rot = -Math.atan2(B.z - A.z, B.x - A.x);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(A.distanceTo(B), 0.02, 0.035), S.dark); bar.position.copy(A).add(B).multiplyScalar(0.5); bar.rotation.y = rot; S.fixG.add(bar);
      const n = o.n || 3;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, sx = x + (x2 - x) * t, sy = y + (y2 - y) * t;
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 16), S.dark); body.position.copy(P(sx, sy, cy - 0.09)); S.fixG.add(body);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.006, 16), S.matOff); lens.position.copy(P(sx, sy, cy - 0.153)); S.fixG.add(lens); f.meshes.push(lens);
        f.glows.push(glowAt(P(sx, sy, gy), 1.1, 1.1, 0.3));
      }
      src = P((x + x2) / 2, (y + y2) / 2, cy - 0.25);
    } else if (type === 'cove') {
      const hh = o.h === 'ceil' ? cy - 0.12 : fy + o.h, x2 = o.x2, y2 = o.y2;
      const seg = o.rect ? [[x, y, x2, y], [x2, y, x2, y2], [x2, y2, x, y2], [x, y2, x, y]] : [[x, y, x2, y2]];
      for (const [a, b, c, e] of seg) {
        const A = P(a, b, hh), B = P(c, e, hh), len = A.distanceTo(B);
        const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.03), S.matOff); m.position.copy(A).add(B).multiplyScalar(0.5); m.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x); S.fixG.add(m); f.meshes.push(m);
        const g = glowAt(P((a + c) / 2, (b + e) / 2, probeFloor(d, S.floors, (a + c) / 2, (b + e) / 2, fy) + 0.015), len + 0.8, 1.2, 0.3); g.rotation.z = -Math.atan2(B.z - A.z, B.x - A.x); f.glows.push(g);
      }
      src = P((x + x2) / 2, (y + y2) / 2, hh);
    } else {   // 壁付け・足元灯・外のポール・浴室灯
      const hh = fy + (o.h || 1.8), w = type === 'foot' ? 0.12 : type === 'pole' ? 0.08 : 0.18;
      if (type === 'pole') { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, o.h, 8), S.dark); p.position.copy(P(x, y, fy + o.h / 2)); S.fixG.add(p); }
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, type === 'foot' ? 0.06 : 0.1, type === 'foot' ? 0.02 : 0.08), S.matOff); m.position.copy(P(x, y, hh)); S.fixG.add(m); f.meshes.push(m);
      src = P(x, y, hh);
      f.glows.push(glowAt(P(x, y, gy), type === 'foot' ? 0.8 : 1.6, type === 'foot' ? 0.8 : 1.6, type === 'foot' ? 0.3 : 0.35));
    }
    f.src = src; f.meshes.forEach((m) => { m.userData.noOcc = true; m.castShadow = false; }); S.fx.push(f);
    // 床の印（上から見たときに器具の位置が分かるように）：○ダウンライト ◎高天井用 大きい○シーリング ●ペンダント ■壁付け・足元灯 ━間接照明
    const mk = (geo, xx, yy, rot) => { const m = new THREE.Mesh(geo, S.markMat); m.rotation.x = -Math.PI / 2; if (rot) m.rotation.z = rot; m.position.copy(P(xx, yy, gy + 0.008)); m.renderOrder = 6; S.markG.add(m); };
    if (type === 'dl') mk(new THREE.RingGeometry(0.06, 0.09, 24), x, y);
    else if (type === 'dlh') { mk(new THREE.RingGeometry(0.06, 0.09, 24), x, y); mk(new THREE.RingGeometry(0.13, 0.16, 28), x, y); }
    else if (type === 'ceil') mk(new THREE.RingGeometry(0.22, 0.27, 36), x, y);
    else if (type === 'pend') mk(new THREE.CircleGeometry(o.r ? o.r * 0.65 : 0.09, 20), x, y);
    else if (type === 'rail') { const L = Math.hypot((o.x2 - x) / 100, (o.y2 - y) / 100); mk(new THREE.PlaneGeometry(L, 0.025), (x + o.x2) / 2, (y + o.y2) / 2, -Math.atan2(o.y2 - y, o.x2 - x)); for (let i = 0; i < (o.n || 3); i++) { const t = (i + 0.5) / (o.n || 3); mk(new THREE.CircleGeometry(0.05, 16), x + (o.x2 - x) * t, y + (o.y2 - y) * t); } }
    else if (type === 'cove') { const seg = o.rect ? [[x, y, o.x2, y], [o.x2, y, o.x2, o.y2], [o.x2, o.y2, x, o.y2], [x, o.y2, x, y]] : [[x, y, o.x2, o.y2]]; for (const [a, b, c, e] of seg) { const L = Math.hypot((c - a) / 100, (e - b) / 100); mk(new THREE.PlaneGeometry(L, 0.04), (a + c) / 2, (b + e) / 2, -Math.atan2((e - b), (c - a))); } }
    else mk(new THREE.PlaneGeometry(0.12, 0.12), x, y);
  }
  addFan();
  // 部屋ごとの光（明るさの重心と、合計の明るさ）
  S.rooms = ROOMS.map((r) => {
    const fs = S.fx.filter((f) => f.rid === r.id); let lm = 0; const c = new THREE.Vector3();
    for (const f of fs) { lm += f.lm; c.addScaledVector(f.src, f.lm); }
    if (lm) c.multiplyScalar(1 / lm);
    if (fs.length && fs.every((f) => f.type === 'dl' || f.type === 'dlh' || f.type === 'ceil')) c.y -= 0.3;   // 天井の器具は少し下から照らす（壁にも光が回るように）
    return { r, fs, lm, c };
  });
  apply();
}
function glowAt(p, w, h, op) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), S.glowMat.clone()); m.material.opacity = op; m.userData.op = op;
  m.rotation.x = -Math.PI / 2; m.position.copy(p); m.renderOrder = 5; m.userData.noOcc = true; S.glowG.add(m); return m;
}

// ---- 点け方 ----
function roomIsOn(r) {
  if (!S.on) return false;
  if (S.mode === 'pick') return !!S.pick[r.id];
  if (S.mode === 'people' && S.occ) return S.occ.has(r.area);
  return true;
}
function apply() {
  if (!S) return;
  const col = new THREE.Color(COLORS[S.K].c);
  S.matOn.emissive.copy(col);
  for (const R of S.rooms) {
    const on = roomIsOn(R.r);
    for (const f of R.fs) { for (const m of f.meshes) m.material = on ? S.matOn : S.matOff; for (const g of f.glows) { g.visible = on && S.glow; g.material.color.copy(col); } }
  }
  S.poolG.visible = S.on;
  floorMarks();
  for (const l of S.pool) l.color.copy(col);
  assign(true);
}
// 床の印と光の広がりは、上から・外から見るときだけ（中から見ると床のじゃまになる）。印は夜か、照明の一覧を開いているとき
function floorMarks() {
  const inside = S.d.inside && S.d.inside.on;
  S.glowG.visible = !!(S.on && S.glow && !inside);
  // !! が無いと、一覧を開く前は undefined になる。three.js は undefined を「見せる」と扱うので、昼も印が出ていた（12/5）
  S.markG.visible = !!(S.glow && !inside && (S.on || (box && box.style.display !== 'none')));
}
// 本物の光（12個）を、点いている部屋のうち見ている所に近い順に割り当てる
const _cam = new THREE.Vector3();
function assign(force) {
  if (!S || !S.on) return;
  const d = S.d, now = performance.now(); if (!force && now - S.assignT < 200) return; S.assignT = now;
  d.camera.getWorldPosition(_cam); d.rig.worldToLocal(_cam);
  const sim = window._sim && window._sim.isOpen && window._sim.isOpen() ? window._sim.viewFloor && window._sim.viewFloor() : null;
  if (sim === 'both') {   // 上から1・2階を並べて見ているとき：階ごとに近い順に並べ、交互に割り当てる
    const by = (fl) => S.rooms.filter((R) => R.lm && roomIsOn(R.r) && (R.r.fl || 1) === fl).map((R) => ({ R, s: Math.hypot(R.c.x - _cam.x, R.c.z - _cam.z) })).sort((a, b) => a.s - b.s);
    const a = by(1), b = by(2), m = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) m.push(a[i]); if (b[i]) m.push(b[i]); }
    return poolSet(m);
  }
  const camFl = sim || (_cam.y > FL1 + FL2 + 0.5 && _cam.y < FL1 + FL2 + 2.6 ? 2 : _cam.y < FL1 + 2.6 ? 1 : null);
  const cand = S.rooms.filter((R) => R.lm && roomIsOn(R.r)).map((R) => {
    let s = R.c.distanceTo(_cam); if (camFl && R.r.fl && R.r.fl !== camFl) s += 30; return { R, s };
  }).sort((a, b) => a.s - b.s);
  poolSet(cand);
}
function poolSet(cand) {
  const K = 0.16;   // 明るさの合わせ（画面で見て合わせた）
  for (let i = 0; i < S.pool.length; i++) {
    const l = S.pool[i], c = cand[i];
    if (!c) { l.intensity = 0; continue; }
    l.position.copy(c.R.c); l.intensity = c.R.lm / (4 * Math.PI) * K;
  }
}
function setOn(on) { if (!S) return; S.on = !!on; apply(); refreshBox(); }
// スイッチ・コンセントの印を押したとき（12/9 tap_u.js から）：その部屋の照明だけを点ける・消す。昼でも点けられる
// fl：1・2（ロフトは 'L'）、x・y：平面図の cm。返り値 { name, on }（部屋が見つからなければ null）
function toggleRoomAt(fl, x, y) {
  if (!S) return null;
  const F = fl === 'L' ? 2 : +fl;
  const inR = (r) => (r.fl || 1) === F && r.r.some(([a, b, c, e]) => x >= a && x <= c && y >= b && y <= e);
  const r = ROOMS.find(inR); if (!r) return null;
  if (!S.on || S.mode !== 'pick') {   // 全部点いている（夜）・人のいる部屋だけ、のときは、今点いている部屋を引き継いで「選んだ部屋だけ」に
    const was = {}; for (const q of ROOMS) was[q.id] = S.on ? roomIsOn(q) : false;
    S.pick = was; S.mode = 'pick'; S.on = true; S.tapPick = true;
  }
  S.pick[r.id] = !S.pick[r.id];
  if (!Object.values(S.pick).some(Boolean) && !S.d.ext.isNight()) S.on = false;   // 昼に全部消したら元どおり
  apply(); refreshBox();
  return { name: r.name, on: !!S.pick[r.id] && S.on };
}

// ---- 一覧の板 ----
const css = `
#lightbox{position:fixed;right:8px;top:8px;z-index:61;width:min(420px,94vw);max-height:70vh;overflow:auto;-webkit-overflow-scrolling:touch;background:rgba(28,30,33,.94);color:#fff;border-radius:14px;padding:8px 12px;font-size:13px;line-height:1.45;box-shadow:0 6px 20px rgba(0,0,0,.4);display:none}
#lightbox select,#lightbox button{font:inherit;font-size:13px;border-radius:8px;border:1px solid #555;background:#2c3035;color:#fff;padding:5px 8px;margin:2px;touch-action:manipulation}
#lightbox table{border-collapse:collapse;width:100%;font-size:12.5px;margin-top:6px}#lightbox td,#lightbox th{border-bottom:1px solid #444;padding:3px 4px;text-align:left;vertical-align:top}
#lightbox .sub{color:#b8bcc0;font-size:12px}#lightbox .ok{color:#9fd59f}#lightbox .low{color:#ffb27a}
#lightbox td select{max-width:100%;font-size:12.5px;padding:4px 5px;margin:0 0 2px;border-color:#e0a03a}
`;
function el(h) { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; }
let box = null;
function openBox() {
  if (!box) {
    document.head.append(el(`<style>${css}</style>`));
    box = el(`<div id="lightbox"><div style="display:flex;align-items:center;gap:6px"><b style="flex:1">照明の案（たたき台）</b><button id="lbx" aria-label="閉じる">✕</button></div>
      <div class="sub">夜（日の入り後）は自動で点きます。<b style="color:#e0a03a">「器具」の欄で、部屋ごとに器具の種類を選べます</b>（この端末に残ります）。種類・数・明るさは一般的な目安で、まだ何も決まっていません【推測】</div>
      <div><select id="lbk">${Object.entries(COLORS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select>
        <select id="lbm"><option value="all">全部点ける</option><option value="pick">部屋を選んで点ける</option><option value="people">人のいる所だけ（暮らしの動き）</option></select>
        <button id="lbn">夜にする</button></div>
      <div><label class="sub"><input type="checkbox" id="lbg" checked> 器具の印と光の広がりを床に出す（上から見ると器具の位置が分かる）</label></div>
      <div id="lbt"></div></div>`);
    document.body.append(box);
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
    box.querySelector('#lbx').onclick = () => { box.style.display = 'none'; apply(); };
    box.querySelector('#lbk').onchange = (e) => { S.K = +e.target.value; apply(); };
    box.querySelector('#lbm').onchange = (e) => { S.mode = e.target.value; apply(); refreshBox(); };
    box.querySelector('#lbg').onchange = (e) => { S.glow = e.target.checked; apply(); };
    box.querySelector('#lbn').onclick = () => { const n = document.getElementById('night'); const on = !S.d.ext.isNight(); S.d.ext.setNight(on); if (n) n.checked = on; };
    box.querySelector('#lbt').addEventListener('change', (e) => {
      const vid = e.target.dataset && e.target.dataset.var; if (vid) { setVar(vid, e.target.value); return; }
      const id = e.target.dataset && e.target.dataset.room; if (!id) return; S.pick[id] = e.target.checked; if (S.mode !== 'pick') { S.mode = 'pick'; box.querySelector('#lbm').value = 'pick'; } apply(); });
  }
  box.querySelector('#lbk').value = S.K; box.querySelector('#lbm').value = S.mode;
  box.style.display = 'block'; apply(); refreshBox();
}
function refreshBox() {
  if (!box || box.style.display === 'none' || !S.rooms) return;
  box.querySelector('#lbn').textContent = S.d.ext.isNight() ? '昼に戻す' : '夜にする';
  let h = '<table><tr><th></th><th>部屋</th><th>器具</th><th>合計</th><th>目安との比較</th></tr>';
  const ldk = S.rooms.filter((R) => R.r.grp === 'LDK').reduce((s, R) => s + R.lm, 0);
  for (const R of S.rooms) {
    const cnt = {}; for (const f of R.fs) { const n = TYPES[f.type].name.replace(/（.*/, ''); cnt[n] = (cnt[n] || 0) + 1; }
    const kinds = Object.entries(cnt).map(([n, c]) => n + (c > 1 ? '×' + c : '')).join('・') || '—';
    const sen = R.fs.some((f) => f.o.sensor) ? '<div class="sub">人感センサー向きの器具あり</div>' : '';
    const notes = R.fs.filter((f) => f.o.note).map((f) => f.o.note); const nt = notes.length ? `<div class="sub">${[...new Set(notes)].join('／')}</div>` : '';
    let cmp = '<span class="sub">—</span>';
    if (R.r.jo) { const n = need(R.r.jo), ok = R.lm >= n; cmp = `<span class="${ok ? 'ok' : 'low'}">${R.r.jo}畳：目安 ${n.toLocaleString()}lm 以上${R.r.jo < 4.5 ? '【推測】' : ''} → ${ok ? '足りる' : '少なめ'}</span>`; }
    if (R.r.id === 'ldkmid') { const n = need(LDK_JO); cmp = `<span class="${ldk >= n ? 'ok' : 'low'}">LDK 全体 ${LDK_JO}畳：${ldk.toLocaleString()}lm／目安 ${n.toLocaleString()}lm 以上【推測】（14畳より広い分は同じ割合で延ばした）</span>`; }
    const a = areaM2(R.r), V = VARS[R.r.id], cur = varOf(R.r.id);
    const fanNote = R.r.id === 'living' && S.fan ? `<div class="sub">吹抜けの真ん中にシーリングファン（羽根5枚・直径132cm・羽根は床から約${S.fan.blade.toFixed(1)}m）。${cur && cur.id === 'fanlight' ? 'この案はファンの下に照明が付く' : '照明は付けない（照明は上で選ぶ）'}</div>` : '';
    const sel = V ? `<select data-var="${R.r.id}" aria-label="${R.r.name}の照明の種類">${V.map((v) => `<option value="${v.id}" ${v === cur ? 'selected' : ''}>${v.name}</option>`).join('')}</select>` : '';
    h += `<tr><td><input type="checkbox" data-room="${R.r.id}" ${roomIsOn(R.r) || (S.mode === 'pick' && S.pick[R.r.id]) ? 'checked' : ''}></td><td>${R.r.name}${a ? `<div class="sub">約${a.toFixed(1)}㎡</div>` : ''}</td><td>${sel}${V ? `<div class="sub">${kinds}</div>` : kinds}${sen}${nt}${fanNote}</td><td>${R.lm.toLocaleString()}lm</td><td>${cmp}</td></tr>`;
  }
  const tot = S.rooms.reduce((s, R) => s + R.lm, 0), w = Math.round(tot / 100);   // LED はおよそ 1W で 100lm
  h += `</table><div class="sub" style="margin-top:6px">【計算】全部で ${S.fx.length} 台・${tot.toLocaleString()}lm。全部点けると約 ${w}W（LED はおよそ 100lm/W として）。<br>目安は「日本照明工業会のシーリングライトの適用畳数」の下限。ダウンライトだけの部屋は、光が真下に集まるので同じ lm でも部屋の隅は暗めに感じます【推測】</div>`;
  box.querySelector('#lbt').innerHTML = h;
}

// ボタン：外から見るときの左の板、中から見るときの下の操作
function addButtons() {
  const ui = document.getElementById('ui'), bar = document.querySelector('#bar #exit'), night = document.getElementById('night');
  if (!ui || !bar) return setTimeout(addButtons, 500);
  const b1 = document.createElement('button'); b1.textContent = '照明の案（部屋ごとの一覧）'; b1.style.cssText = 'margin:4px 0'; b1.onclick = openBox;
  if (night && night.parentNode) night.parentNode.parentNode.insertBefore(b1, night.parentNode.nextSibling); else ui.append(b1);
  const b2 = document.createElement('button'); b2.textContent = '照明'; b2.onclick = openBox; bar.parentNode.insertBefore(b2, bar);
}

function start() { if (!build()) setTimeout(start, 700); }
start();
window._light = {
  open: openBox, apply, setOcc: (set) => { if (!S) return; const k = set ? [...set].sort().join('|') : ''; if (k === S.occK) return; S.occK = k; S.occ = set; if (S.mode === 'people') apply(); },
  setMode: (m) => { if (!S) return; S.mode = m; apply(); if (box) box.querySelector('#lbm').value = m; refreshBox(); },
  isRoomOn: (r) => !!S && roomIsOn(r), color: () => new THREE.Color(COLORS[S.K].c),
  mode: () => S && S.mode, toggleRoomAt, ROOMS, FIX, TYPES, VARS, setVar: (id, v) => S && setVar(id, v), state: () => S,
};
