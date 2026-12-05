// 足せる家具のカタログ（12/5）。大きさは一般的な製品の目安（cm）。形は簡単な箱と棒で作る。正面＝ローカルの +z
// move_u.js の「＋家具を足す」から使う。家にもとからある家具（テーブル・ベッドなど）とは別に、何台でも置ける
import * as THREE from 'three';
import { buildModel } from './props_u.js';

const MAT = {};
const m = (col, rough = 0.7, metal = 0) => MAT[col + '_' + rough] || (MAT[col + '_' + rough] = new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: metal }));
const WOOD = 0xb08a62, WOOD_L = 0xd2b48c, WHITE = 0xf2f0ea, FAB = 0x9a948a, DARK = 0x2a2b2d;
function box(g, w, h, d, mat, x = 0, y = 0, z = 0) {   // y は下の面
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o;
}
function post(g, r, h, mat, x, z, y = 0) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), mat); o.position.set(x, y + h / 2, z); o.castShadow = true; g.add(o); return o; }
function legs(g, W, D, H, mat, t = 0.04, ins = 0.04) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, t, H, t, mat, sx * (W / 2 - ins), 0, sz * (D / 2 - ins)); }
function bars(g, x0, z0, x1, z1, y0, h, step, mat) {   // 柵（縦の棒を並べる）
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step));
  for (let i = 0; i <= n; i++) { const k = i / n; post(g, 0.009, h, mat, x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, y0); }
}

const B = {
  dtable(g, W, D, H) { box(g, W, 0.03, D, m(WOOD, 0.55), 0, H - 0.03); legs(g, W, D, H - 0.03, m(WOOD, 0.55), 0.05, 0.06); },
  chair(g, W, D, H) {
    const w = m(WOOD, 0.55); box(g, W, 0.04, D * 0.85, m(FAB, 0.9), 0, 0.41, 0.02); legs(g, W, D * 0.85, 0.41, w, 0.03, 0.04);
    for (const s of [-1, 1]) box(g, 0.03, H - 0.41, 0.03, w, s * (W / 2 - 0.04), 0.41, -D / 2 + 0.06);
    box(g, W - 0.04, 0.16, 0.025, w, 0, H - 0.2, -D / 2 + 0.06);
  },
  bench(g, W, D, H) { box(g, W, 0.04, D, m(WOOD, 0.55), 0, H - 0.04); legs(g, W, D, H - 0.04, m(WOOD, 0.55), 0.04, 0.05); },
  sofa(g, W, D, H) {
    const f = m(FAB, 0.95), c = m(0xb0aa9e, 0.95);
    box(g, W, 0.22, D, f, 0, 0.12); box(g, W, 0.42, 0.2, f, 0, 0.34, -D / 2 + 0.1);
    for (const s of [-1, 1]) box(g, 0.16, 0.3, D, f, s * (W / 2 - 0.08), 0.34);
    const n = W > 1.8 ? 3 : 2, cw = (W - 0.32) / n;
    for (let i = 0; i < n; i++) box(g, cw - 0.02, 0.1, D - 0.26, c, -W / 2 + 0.16 + cw * (i + 0.5), 0.34, 0.08);
    legs(g, W, D, 0.12, m(DARK, 0.5), 0.03, 0.06);
  },
  couch(g, W, D, H) {   // L字（左が長い）
    const f = m(FAB, 0.95), c = m(0xb0aa9e, 0.95), d2 = 0.9;
    box(g, W, 0.22, d2, f, 0, 0.12, -D / 2 + d2 / 2); box(g, 0.8, 0.22, D - d2, f, -W / 2 + 0.4, 0.12, d2 / 2);
    box(g, W, 0.42, 0.2, f, 0, 0.34, -D / 2 + 0.1); box(g, 0.16, 0.3, d2, f, W / 2 - 0.08, 0.34, -D / 2 + d2 / 2);
    box(g, W - 0.36, 0.1, d2 - 0.26, c, 0.02, 0.34, -D / 2 + d2 / 2 + 0.08); box(g, 0.7, 0.1, D - d2, c, -W / 2 + 0.4, 0.34, d2 / 2);
  },
  lowtable(g, W, D, H) { box(g, W, 0.03, D, m(WOOD_L, 0.55), 0, H - 0.03); legs(g, W, D, H - 0.03, m(WOOD_L, 0.55), 0.04, 0.05); },
  tvboard(g, W, D, H) {
    box(g, W, H - 0.06, D, m(WOOD, 0.6), 0, 0.06); legs(g, W, D, 0.06, m(DARK, 0.5), 0.03, 0.06);
    for (const k of [-1, 1]) box(g, W / 2 - 0.04, 0.005, 0.005, m(DARK, 0.5), k * W / 4, H - 0.08, D / 2);
  },
  crib(g, W, D, H) {
    const w = m(WHITE, 0.6); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.04, H, 0.04, w, sx * (W / 2 - 0.02), 0, sz * (D / 2 - 0.02));
    box(g, W - 0.06, 0.1, D - 0.06, m(0xeef0f3, 0.9), 0, 0.42);   // 床板の高さ 約42cm（高さは変えられる製品が多い）
    for (const y of [0.4, H - 0.04]) { box(g, W, 0.03, 0.03, w, 0, y, D / 2 - 0.02); box(g, W, 0.03, 0.03, w, 0, y, -D / 2 + 0.02); box(g, 0.03, 0.03, D, w, W / 2 - 0.02, y); box(g, 0.03, 0.03, D, w, -W / 2 + 0.02, y); }
    for (const sz of [-1, 1]) bars(g, -W / 2 + 0.04, sz * (D / 2 - 0.02), W / 2 - 0.04, sz * (D / 2 - 0.02), 0.43, H - 0.47, 0.08, w);
    for (const sx of [-1, 1]) bars(g, sx * (W / 2 - 0.02), -D / 2 + 0.04, sx * (W / 2 - 0.02), D / 2 - 0.04, 0.43, H - 0.47, 0.08, w);
  },
  playpen(g, W, D, H) {
    const w = m(0xf4f1e8, 0.6);
    for (const [x0, z0, x1, z1] of [[-W / 2, -D / 2, W / 2, -D / 2], [W / 2, -D / 2, W / 2, D / 2], [W / 2, D / 2, -W / 2, D / 2], [-W / 2, D / 2, -W / 2, -D / 2]]) {
      bars(g, x0, z0, x1, z1, 0.02, H - 0.05, 0.1, w);
      const L = Math.hypot(x1 - x0, z1 - z0), o = box(g, L, 0.03, 0.03, w, (x0 + x1) / 2, H - 0.03, (z0 + z1) / 2); o.rotation.y = Math.atan2(-(z1 - z0), x1 - x0);
    }
    box(g, W - 0.04, 0.015, D - 0.04, m(0xc9d8e6, 0.9), 0, 0);   // マット
  },
  randoseru(g, W, D, H) {
    const w = m(WOOD_L, 0.6); box(g, W, H, 0.02, w, 0, 0, -D / 2 + 0.01);
    for (const s of [-1, 1]) box(g, 0.02, H, D, w, s * (W / 2 - 0.01), 0);
    for (const y of [0, 0.35, 0.7, H - 0.02]) box(g, W, 0.02, D, w, 0, y);
    box(g, 0.24, 0.3, 0.2, m(0xb3262b, 0.5), -W / 4, 0.72, 0.03);   // ランドセル
    box(g, 0.3, 0.25, 0.22, m(0x6f7f95, 0.8), W / 5, 0.37, 0.02);   // 教科書
  },
  kiddesk(g, W, D, H) {
    const w = m(WOOD_L, 0.55); box(g, W, 0.03, D, w, 0, H - 0.03);
    for (const s of [-1, 1]) box(g, 0.03, H - 0.03, D, w, s * (W / 2 - 0.015), 0);
    box(g, W, 0.3, 0.2, w, 0, H, -D / 2 + 0.1); box(g, W, 0.02, 0.2, w, 0, H + 0.3, -D / 2 + 0.1);   // 上の棚
    box(g, 0.4, 0.04, 0.38, m(FAB, 0.9), 0, 0.42, D / 2 + 0.25);   // 前のイス（目安）
    { const c = new THREE.Group(); c.position.z = D / 2 + 0.25; legs(c, 0.4, 0.38, 0.42, w, 0.03, 0.03); g.add(c); }   // イスの脚はイスの下に（12/5 机の下に出ていたのを直した）
    box(g, 0.38, 0.3, 0.03, w, 0, 0.62, D / 2 + 0.43);
  },
  bunk(g, W, D, H) {
    const w = m(WOOD, 0.6); for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, H, 0.06, w, sx * (W / 2 - 0.03), 0, sz * (D / 2 - 0.03));
    for (const y of [0.2, 1.05]) { box(g, W - 0.04, 0.06, D - 0.04, w, 0, y); box(g, W - 0.1, 0.14, D - 0.12, m(0xf4f2ee, 0.9), 0, y + 0.06); box(g, W - 0.08, 0.06, D * 0.6, m(0x9fb5c9, 0.9), 0, y + 0.2, D * 0.18); }
    box(g, W - 0.04, 0.04, 0.03, w, 0, H - 0.12, D / 2 - 0.03); box(g, W - 0.04, 0.04, 0.03, w, 0, H - 0.12, -D / 2 + 0.03);   // 上の段の柵
    for (const y of [0.45, 0.75]) box(g, 0.03, 0.03, D * 0.5, w, W / 2 + 0.02, y + 0.3, -D / 4);   // はしご（横）
  },
  bed(g, W, D, H) { buildModel('bed', g, W, D, H, { col: 0xd8d2c4 }); },
  shelf(g, W, D, H) {
    const w = m(WHITE, 0.7); box(g, W, H, 0.015, w, 0, 0, -D / 2 + 0.008);
    for (const s of [-1, 1]) box(g, 0.02, H, D, w, s * (W / 2 - 0.01), 0);
    const n = Math.max(2, Math.round(H / 0.35));
    for (let i = 0; i <= n; i++) box(g, W, 0.02, D, w, 0, (H - 0.02) * i / n);
    const cols = [0x6f7f95, 0xb87a52, 0x7f9a6a, 0xc9b27a];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) box(g, W * 0.18, (H / n) * 0.65, D * 0.7, m(cols[(i + k) % 4], 0.8), -W / 2 + W * (0.18 + 0.27 * k), (H - 0.02) * i / n + 0.02, 0);
  },
  dryer(g, W, D, H) {
    const s = m(0xc9ccd0, 0.4, 0.6); for (const sx of [-1, 1]) { post(g, 0.012, H, s, sx * (W / 2 - 0.02), 0); box(g, 0.03, 0.02, D, s, sx * (W / 2 - 0.02), 0); }
    box(g, W, 0.02, 0.02, s, 0, H - 0.02);
    const cols = [0xe8e2d0, 0x8fa3b8, 0xd8a7a0, 0xf2f2f2];
    for (let i = 0; i < 5; i++) box(g, 0.25, 0.55, 0.01, m(cols[i % 4], 0.95), -W / 2 + 0.2 + i * (W - 0.4) / 4, H - 0.6);
  },
  piano(g, W, D, H) {
    const b = m(0x1e1f22, 0.35); box(g, W, 0.1, D, b, 0, H - 0.18); box(g, W, H - 0.18, 0.02, b, 0, 0, -D / 2 + 0.01);
    for (const s of [-1, 1]) box(g, 0.04, H - 0.08, D, b, s * (W / 2 - 0.02), 0);
    box(g, W - 0.12, 0.02, 0.15, m(0xf5f5f2, 0.4), 0, H - 0.08, D / 2 - 0.08);   // 鍵盤
    box(g, W * 0.5, 0.22, 0.02, b, 0, H, -D / 2 + 0.05);   // 譜面台
  },
};

// [id, 名前, 形, 大きさの選び方 [W, D, H, ラベル]...]
export const CATALOG = [
  ['dining', 'ダイニング', [
    ['dtable', 'ダイニングテーブル', 'dtable', [[180, 90, 72], [160, 85, 72], [150, 80, 72], [135, 80, 72]]],
    ['dchair', 'ダイニングのイス', 'chair', [[45, 52, 80]]],
    ['bench', 'ダイニングベンチ', 'bench', [[120, 35, 43], [150, 35, 43]]],
  ]],
  ['living', 'リビング', [
    ['sofa2', 'ソファ（2人掛け）', 'sofa', [[160, 85, 80], [180, 88, 80]]],
    ['sofa3', 'ソファ（3人掛け）', 'sofa', [[200, 90, 80], [220, 92, 80]]],
    ['couch', 'カウチソファ（L字）', 'couch', [[220, 150, 80], [250, 160, 80]]],
    ['lowtable', 'ローテーブル', 'lowtable', [[100, 50, 40], [120, 60, 40], [80, 80, 40]]],
    ['tvboard', 'テレビボード', 'tvboard', [[150, 40, 40], [180, 45, 40], [210, 45, 40]]],
    ['piano', '電子ピアノ', 'piano', [[136, 35, 80]]],
  ]],
  ['kids', '子ども', [
    ['crib', 'ベビーベッド（標準）', 'crib', [[124, 74, 100]]],
    ['crib_s', 'ベビーベッド（ミニ）', 'crib', [[94, 64, 95]]],
    ['playpen', 'ベビーサークル', 'playpen', [[120, 120, 65], [150, 120, 65]]],
    ['randoseru', 'ランドセルラック', 'randoseru', [[80, 35, 110]]],
    ['kiddesk', '学習机（イス付き）', 'kiddesk', [[100, 60, 72], [110, 65, 72]]],
    ['bunk', '二段ベッド', 'bunk', [[105, 210, 160]]],
  ]],
  ['bed', '寝室', [
    ['bed_s', 'ベッド（シングル）', 'bed', [[100, 200, 45]]],
    ['bed_sd', 'ベッド（セミダブル）', 'bed', [[120, 200, 45]]],
    ['bed_d', 'ベッド（ダブル）', 'bed', [[140, 200, 45]]],
  ]],
  ['store', '収納・その他', [
    ['shelf', '本棚', 'shelf', [[80, 30, 180], [80, 30, 90], [60, 30, 120]]],
    ['dryer', '室内物干し', 'dryer', [[140, 60, 150]]],
  ]],
];
export const ITEMS = {};
for (const [, , list] of CATALOG) for (const it of list) ITEMS[it[0]] = { id: it[0], name: it[1], shape: it[2], sizes: it[3] };
export const sizeTxt = (s) => `${s[0]}×${s[1]}cm`;
export function buildItem(id, v) {
  const it = ITEMS[id], s = it.sizes[Math.min(v || 0, it.sizes.length - 1)], g = new THREE.Group();
  B[it.shape](g, s[0] / 100, s[1] / 100, s[2] / 100);
  return g;
}
