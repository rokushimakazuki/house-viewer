// 暮らしのイメージ：場面ごとに家族（と来客）の人形を置いて、部屋の大きさ・暮らし方を確かめる（12/4）。
// 位置は平面図の cm（原点＝建物の北西の角）、高さは 1階の床からの m。u.html の window._dbg を使う。
// 人形の大きさ：身長と年齢から、頭・胴・脚・腕の長さ、肩幅・腰幅・体の厚みを決める（子どもは頭が大きく脚が短い）。
// 身長は平均くらいの目安（父・母は画面で変えられる）。座る・しゃがむ・正座・寝る などの姿勢は関節の角度で作る。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const PLANQ = new URLSearchParams(location.search).get('plan') || '', P1205 = PLANQ === '1205' || PLANQ === '1205b', P1205B = PLANQ === '1205b';   // 上野さんの 12/5 案（?plan=1205）
const PX = (x) => (x - 477.75) / 100, PZ = (y) => (y - 409.5) / 100;
const FL1 = 0.59, F2 = 3.0, WA = 0.24, DOMA = -0.12;   // 1階の床（モデル）・2階の床・和室の畳・土間（1階の床から）
const PI = Math.PI, clamp = THREE.MathUtils.clamp;
const yawOf = (dx, dy) => Math.atan2(dx, dy);   // 平面の向き → 回転（南＝0、東＝+90°）

// ---------------- 体の寸法 ----------------
const tab = (t, a) => { if (a <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (a <= t[i][0]) { const [a0, v0] = t[i - 1], [a1, v1] = t[i]; return v0 + (v1 - v0) * (a - a0) / (a1 - a0); } return t[t.length - 1][1]; };
const HEAD = [[0, 0.25], [1, 0.22], [3, 0.19], [5, 0.175], [8, 0.16], [10, 0.152], [15, 0.135], [20, 0.13]];   // 頭の高さ／身長
const LEG = [[0, 0.36], [1, 0.38], [3, 0.42], [5, 0.45], [8, 0.475], [10, 0.49], [15, 0.515], [20, 0.52]];     // 股関節の高さ／身長
const ARM = [[0, 0.36], [3, 0.4], [8, 0.42], [20, 0.44]];                                                       // 腕の長さ／身長
function dims(H, age, fem) {
  const hf = tab(HEAD, age), lf = tab(LEG, age) - (fem && age >= 15 ? 0.01 : 0), nf = age < 1 ? 0.02 : age < 10 ? 0.03 : 0.035;
  const L = lf * H, head = hf * H, neck = nf * H, trunk = H - L - head - neck, kid = age < 12, chub = age < 2 ? 1.25 : kid ? 1.1 : 1, arm = tab(ARM, age) * H;
  const wide = age < 2 ? 1.1 : 1;
  return {
    H, age, L, head, neck, trunk, arm, T: 0.47 * L, S: 0.45 * L, A: 0.08 * L, up: 0.42 * arm, fo: 0.33 * arm, ha: 0.25 * arm,
    shW: (fem ? 0.235 : 0.245) * H * wide, hipW: (fem ? 0.205 : 0.19) * H * wide, chD: 0.13 * H * chub,
    rT: 0.042 * H * chub, rS: 0.028 * H * chub, rU: 0.026 * H * chub, rF: 0.021 * H * chub, rN: 0.028 * H,
    hw: head * (kid ? 0.74 : 0.68), hd: head * (kid ? 0.86 : 0.82), pelH: trunk * 0.36,
  };
}

// ---------------- 人形 ----------------
const MC = {};
const mat = (c, r = 0.8) => MC[c + '/' + r] || (MC[c + '/' + r] = new THREE.MeshStandardMaterial({ color: c, roughness: r }));
const SKIN = 0xeccbb0, SOCK = 0xdedad2, SHOE = 0x3a3a3c;
function mesh(geo, m) { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.userData.noAO = true; o.userData.person = true; return o; }
function limb(r, L, m) { const g = new THREE.CapsuleGeometry(r, Math.max(0.002, L - 2 * r), 4, 10); g.translate(0, -L / 2, 0); return mesh(g, m); }   // 関節から下（-y）へ
function rbox(w, h, d, r, m) { r = Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); return mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); }
function build(p) {
  const D = dims(p.H / 100, p.age, p.fem), J = { D, p };
  const shirt = mat(p.col), pants = mat(p.pants ?? (p.age < 12 ? 0x5b6b80 : 0x3a3f48), 0.85), skin = mat(SKIN, 0.7), hair = mat(p.hair ?? 0x2b211c, 0.9);
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); J.root = root; J.body = body;
  const pel = rbox(D.hipW, D.pelH, D.chD * 0.95, D.chD * 0.35, pants); pel.position.y = D.pelH * 0.25; body.add(pel);
  const spine = new THREE.Group(); spine.position.y = D.pelH * 0.7; body.add(spine); J.spine = spine;
  const chH = D.trunk - D.pelH * 0.7; J.chH = chH;
  const ch = rbox(D.shW * 0.8, chH, D.chD, D.chD * 0.42, shirt); ch.position.y = chH / 2; spine.add(ch);
  const neck = new THREE.Group(); neck.position.y = chH - 0.01; spine.add(neck); J.neck = neck;
  const nk = mesh(new THREE.CylinderGeometry(D.rN, D.rN * 1.15, D.neck + 0.03, 12), skin); nk.position.y = D.neck / 2; neck.add(nk);
  const head = new THREE.Group(); head.position.y = D.neck; neck.add(head); J.head = head;
  const hm = mesh(new THREE.SphereGeometry(0.5, 20, 14), skin); hm.scale.set(D.hw, D.head, D.hd); hm.position.set(0, D.head * 0.5, D.head * 0.03); head.add(hm);
  // 髪（長い髪は後ろへ長く）。顔は出す
  // 傾けるのは形（球）の方で、縦長の頭の形には合わせたまま。物ごと傾けると縦長の髪が後ろへ倒れ、頭のてっぺんの前が出てしまう（12/4）
  const long = p.long, hg = new THREE.SphereGeometry(0.5, 20, 12, 0, 2 * PI, 0, PI * (long ? 0.64 : 0.52));
  hg.rotateX(long ? -0.95 : -0.5);
  const hc = mesh(hg, hair); hc.scale.set(D.hw * 1.07, D.head * 1.05, D.hd * 1.07); hc.position.copy(hm.position); head.add(hc);
  for (const s of [1, -1]) { const e = mesh(new THREE.SphereGeometry(D.head * 0.035, 8, 6), mat(0x202020, 0.4)); e.position.set(s * D.hw * 0.2, D.head * 0.56, D.head * 0.03 + D.hd * 0.47); head.add(e); }
  const nose = mesh(new THREE.SphereGeometry(D.head * 0.045, 8, 6), skin); nose.position.set(0, D.head * 0.45, D.head * 0.03 + D.hd * 0.5); head.add(nose);
  const eye = new THREE.Object3D(); eye.position.set(0, D.head * 0.56, D.head * 0.03 + D.hd * 0.45); head.add(eye); J.eye = eye;
  J.sh = []; J.el = []; J.hip = []; J.kn = []; J.an = []; J.feet = [];
  for (const s of [1, -1]) {   // +1＝左（+x）
    const sh = new THREE.Group(); sh.position.set(s * (D.shW / 2 - D.rU), chH - D.rU * 1.1, 0); spine.add(sh);
    sh.add(limb(D.rU, D.up + D.rU * 0.5, shirt));
    const el = new THREE.Group(); el.position.y = -D.up; sh.add(el);
    el.add(limb(D.rF, D.fo, p.age < 1 ? shirt : skin));
    const hand = mesh(new THREE.SphereGeometry(0.5, 10, 8), skin); hand.scale.set(D.rF * 2.0, D.ha, D.rF * 1.25); hand.position.y = -D.fo - D.ha * 0.42; el.add(hand);
    J.sh.push(sh); J.el.push(el);
    const hip = new THREE.Group(); hip.position.set(s * D.hipW * 0.26, 0, 0); body.add(hip);
    hip.add(limb(D.rT, D.T + D.rT * 0.5, pants));
    const kn = new THREE.Group(); kn.position.y = -D.T; hip.add(kn);
    kn.add(limb(D.rS, D.S + D.rS * 0.3, p.age < 1 ? shirt : pants));
    const an = new THREE.Group(); an.position.y = -D.S; kn.add(an);
    const fl = 0.155 * D.H, fh = D.A * 0.85;
    const ft = rbox(D.rS * 2.1, fh, fl, Math.min(fh, D.rS) * 0.45, mat(p.age < 1 ? SKIN : SOCK, 0.8)); ft.position.set(0, -D.A + fh / 2, fl * 0.3); an.add(ft);
    J.hip.push(hip); J.kn.push(kn); J.an.push(an); J.feet.push(ft);
  }
  return J;
}

// ---------------- 姿勢 ----------------
// 腕：[肩を前へ（x）, 肩を外へ（z）, ひじ（x）, 腕を内へひねる] × 左・右
const ARMS = {
  side: [[0.05, 0.12, -0.15]],
  table: [[-0.45, 0.06, -1.35, 0.5]],                       // テーブルに手を置く・食べる
  work: [[-0.38, 0.08, -1.3, 0.45]],                        // 台の上で作業
  lap: [[-0.25, 0.1, -0.95]],                         // ひざの上
  play: [[-0.75, 0.12, -0.75, 0.3]],                       // 前で手を動かす
  back: [[0.4, 0.3, 0]],                              // 後ろに手をつく
  cradle: [[-0.45, -0.2, -1.8], [-0.7, -0.15, -1.35]],   // 赤ちゃんを抱っこ
  reach: [[0.05, 0.12, -0.15], [-2.55, -0.05, -0.25]],   // 右手を上の棚へ
  help: [[-1.0, 0.1, -0.5]],                          // しゃがんで前に手をのばす
  prone: [[-2.25, 0.25, -0.9]],                       // うつ伏せでひじをつく
};
function setArms(J, k) {
  const A = ARMS[k] || ARMS.side;
  for (let i = 0; i < 2; i++) { const s = i === 0 ? 1 : -1, [x, z, e, tw = 0] = A[i] || A[0]; J.sh[i].rotation.set(x, -s * tw, s * z); J.el[i].rotation.set(e, 0, 0); }
}
function legsSit(J, py) {   // 座面の高さ（股関節の高さ py）から、足が床に届くように太もも・すねの角度を決める（届かなければぶらぶら）
  const D = J.D, Ls = D.S + D.A, T = D.T;
  const a = Math.asin(clamp((Ls * 0.906 - py) / T, -0.21, 0.64)), kh = py + T * Math.sin(a), phi = kh >= Ls ? 0.12 : Math.acos(kh / Ls);
  for (let i = 0; i < 2; i++) { J.hip[i].rotation.set(-(PI / 2 + a), 0, (i ? -1 : 1) * 0.07); J.kn[i].rotation.x = PI / 2 + a - phi; J.an[i].rotation.x = phi; }
}
// 姿勢を付ける。戻り値：股関節の高さ（足の床から m）。lying＝寝ている（頭の向きを足す角度）
function pose(J, name, o = {}) {
  const D = J.D;
  for (const g of [J.body, J.spine, J.neck, J.head, ...J.sh, ...J.el, ...J.hip, ...J.kn, ...J.an]) g.rotation.set(0, 0, 0);
  setArms(J, o.arms || 'side'); J.lyingYaw = 0;
  const legs = (f) => { for (let i = 0; i < 2; i++) f(i); };
  let py = D.L;
  switch (name) {
    case 'stand': break;
    case 'sit': py = o.seat + 0.05 * D.H; legsSit(J, py); J.spine.rotation.x = o.lean ?? 0.04; break;
    case 'seiza': {
      py = 0.115 * D.H; const a = Math.asin(clamp((D.rS - py) / D.T, -1, 1));
      legs((i) => { J.hip[i].rotation.x = -(PI / 2 + a); J.kn[i].rotation.x = PI + a; J.an[i].rotation.x = PI / 2; }); J.spine.rotation.x = 0.06; break;
    }
    case 'longsit': py = 0.065 * D.H; legs((i) => { J.hip[i].rotation.set(-PI / 2, 0, (i ? -1 : 1) * 0.12); }); J.spine.rotation.x = 0.18; break;
    case 'kneel': py = D.T + D.rS; legs((i) => { J.kn[i].rotation.x = PI / 2; J.an[i].rotation.x = PI / 2; }); J.spine.rotation.x = 0.12; break;
    case 'crouch': {
      const phi = 0.55, Ls = D.S + D.A, kh = Ls * Math.cos(phi); py = Math.max(kh * 0.5, D.rT * 1.6);
      const a = Math.asin(clamp((kh - py) / D.T, -1, 1));
      legs((i) => { J.hip[i].rotation.set(-(PI / 2 + a), 0, (i ? -1 : 1) * 0.28); J.kn[i].rotation.x = phi + PI / 2 + a; J.an[i].rotation.x = -phi; });
      J.spine.rotation.x = 0.5; J.neck.rotation.x = -0.25; break;
    }
    case 'lie_back': J.body.rotation.x = -PI / 2; py = o.surf + D.chD * 0.48; J.lyingYaw = PI; setArms(J, 'side'); J.sh.forEach((s, i) => { s.rotation.z = (i ? -1 : 1) * 0.22; }); break;
    case 'lie_front':
      J.body.rotation.x = PI / 2; py = o.surf + D.chD * 0.48; J.spine.rotation.x = -0.4; J.neck.rotation.x = -0.35; setArms(J, 'prone');
      legs((i) => { J.kn[i].rotation.x = i ? 1.1 : 0.6; }); break;
    case 'crawl': {
      py = D.T + D.rS; const sd = D.trunk - D.pelH * 0.3, t = Math.asin(clamp((D.arm - py) / sd, 0, 0.6)), b = PI / 2 - t;
      J.body.rotation.x = b; J.neck.rotation.x = -0.9;
      for (let i = 0; i < 2; i++) { J.sh[i].rotation.set(-b, 0, 0); J.el[i].rotation.set(0, 0, 0); J.hip[i].rotation.x = -b; J.kn[i].rotation.x = PI / 2; J.an[i].rotation.x = PI / 2; }
      break;
    }
  }
  if (o.neck != null) J.neck.rotation.x += o.neck;
  if (o.turn != null) J.neck.rotation.y = o.turn;
  if (!/^lie/.test(name)) J.body.position.y = py; else J.body.position.y = py;
  return py;
}

// ---------------- 家族・来客 ----------------
// 父・母の身長は画面で変えられる（はじめは 165・155cm＝本人に聞いた値 12/4）。子どもは平均くらい（厚労省・文科省の発育の統計の目安）
const AGE = {
  move: { label: '引っ越しの頃（2027）', k1: { age: 5, H: 108 }, k2: { age: 3, H: 93 }, k3: { age: 0.5, H: 67, name: '赤ちゃん' } },
  y5: { label: '5年後（2032）', k1: { age: 10, H: 138 }, k2: { age: 8, H: 126 }, k3: { age: 5, H: 109, name: '3人目' } },
};
let parentH = { papa: 165, mama: 155 };
try { const s = JSON.parse(localStorage.getItem('ppl_h_u2') || 'null'); if (s && s.papa > 100 && s.mama > 100) parentH = s; } catch (e) { /* 使えないときは仮の値 */ }
function person(id, mode) {
  const A = AGE[mode];
  switch (id) {
    case 'papa': return { id, name: '父', H: parentH.papa, age: 32, col: 0x3f6fb0 };
    case 'mama': return { id, name: '母', H: parentH.mama, age: 33, fem: true, long: true, col: 0xd05a5a };
    case 'k1': return { id, name: '息子', H: A.k1.H, age: A.k1.age, col: 0xe89a20 };
    case 'k2': return { id, name: '娘', H: A.k2.H, age: A.k2.age, fem: true, long: true, col: 0x4aa060 };
    case 'k3': return { id, name: A.k3.name, H: A.k3.H, age: A.k3.age, col: 0xe880b0, pants: A.k3.age < 1 ? 0xf3e3ea : undefined };
    case 'g1': return { id, name: '祖父（仮）', H: 166, age: 65, col: 0x6d6a8a, hair: 0x9a9894, pants: 0x55524e };
    case 'g2': return { id, name: '祖母（仮）', H: 152, age: 63, fem: true, col: 0xa07a5a, hair: 0x8f8a86 };
  }
}

// ---------------- 場面 ----------------
// 人：{ id, at:[x,y]（股関節の真下）, fl:足の床の高さ, face:[dx,dy], pose, seat:座面の高さ, arms, ... }
// 寝る人は head:[x,y]（頭のてっぺん）と dir:[dx,dy]（足→頭の向き）、surf：寝る面の高さ
// y5：5年後の置き方（null＝出さない）。hold：抱っこする人の id
const NCH = (x) => ({ at: [x, 125], face: [0, 1] }), SCH = (x) => ({ at: [x, 260], face: [0, -1] });   // ダイニングの椅子（北の列・南の列）。12/5 テーブルを北へ20cm
const DIN = (o) => Object.assign({ pose: 'sit', seat: 0.45, arms: 'table', neck: 0.25 }, o);
const BOUNCER = { id: 'k3', at: [374, 192], face: [1, 0], pose: 'sit', seat: 0.12, lean: -0.95, arms: 'lap', prop: 'bouncer' };
const SCENES = [
  {
    id: 'dinner', name: '夕ごはん（家族5人）', fl: 0, view: { p: [345, 335], look: [560, 190], pitch: -24 }, sign: [500, 192, 2.1],
    people: [
      DIN({ id: 'papa', ...NCH(441.5) }), DIN({ id: 'mama', ...NCH(561.5) }),
      DIN({ id: 'k1', ...SCH(441.5) }), DIN({ id: 'k2', ...SCH(501.5), seat: 0.55, prop: 'booster', y5: { seat: 0.45, prop: null } }),
      Object.assign({}, BOUNCER, { y5: DIN({ ...SCH(561.5) }) }),
    ],
    dims: [[480, 282, 480, 364, 0.3, '約82cm'], [470, 7.5, 470, 103, 0.3, '約95cm']],
    notes: [
      '【計算】テーブル 180×90cm・椅子6脚（キッチンに横づけ）。12/5 の最初の案でテーブルを北へ20cm。南の列の椅子の背から和室の段まで 約82cm（柱の所は 約76cm。前は約62cm）。座っている人の後ろを、前を向いたまま通れる',
      '【計算】北の列の椅子の背から北の壁まで 約95cm（前は約115cm）。キッチンへ行く通り道。1人なら普通に通れる（すれ違いは 110〜120cm が目安）',
      '【仮】座る場所は例。3歳は普通の椅子だと低いので、子ども用の座面（+10cm）を置いた。赤ちゃんはテーブルの西の端でバウンサー',
    ],
  },
  {
    id: 'kitchen', name: '朝：キッチンに大人2人・子どもは朝ごはん', fl: 0, view: { p: [455, 100], look: [800, 112], pitch: -14 }, sign: [730, 110, 2.15],
    people: [
      { id: 'mama', at: [720, 141], face: [0, 1], pose: 'stand', arms: 'work', neck: 0.35 },
      { id: 'papa', at: [650, 81], face: [0, -1], pose: 'stand', arms: 'work', neck: 0.3 },
      DIN({ id: 'k1', ...SCH(441.5) }), DIN({ id: 'k2', ...SCH(501.5), seat: 0.55, prop: 'booster', y5: { seat: 0.45, prop: null } }),
      Object.assign({}, BOUNCER, { y5: DIN({ ...SCH(561.5) }) }),
    ],
    dims: [[790, 60, 790, 161, 0.95, '通路 約101cm']],
    notes: [
      '【計算】カップボードの前からキッチンまで 約101cm。母がキッチン、父がカップボードで背中合わせに立つと、背中の間は 約40cm。3人目は後ろを通れない',
      '【推測】朝の支度が重なる時間は、冷蔵庫（通路の東の端）とカップボードの使う順番がぶつかりやすい',
    ],
  },
  {
    id: 'play', name: '和室で遊ぶ', fl: WA, view: { p: [690, 600], fl: 0, look: [430, 440], pitch: -26 }, sign: [455, 500, 2.2],
    people: [
      { id: 'k1', at: [400, 583], face: [0, -1], pose: 'kneel', arms: 'play', neck: 0.35, y5: { id: 'k2' } },
      { id: 'k2', at: [388, 420], face: [-1, 0], pose: 'stand', arms: 'work', neck: 0.2, y5: { id: 'k3' } },
      { id: 'k3', head: [565, 404], dir: [1, 0], pose: 'lie_back', surf: WA, y5: { id: 'k1', at: [505, 408], face: [1, 0], pose: 'longsit', arms: 'play', neck: 0.3, head: null } },
      { id: 'mama', at: [452, 428], face: [1, 0], pose: 'seiza', arms: 'lap', neck: 0.35 },
      { id: 'papa', at: [584, 428], fl: 0, face: [1, 0], pose: 'sit', seat: WA, arms: 'back', turn: -0.6 },
    ],
    dims: [[318.5, 630, 591.5, 630, 0.3, '2.73m（4.5帖）']],
    notes: [
      '4.5帖（2.73m四方）に、すべり台・おままごとキッチン・おもちゃ棚を置いた残りで遊ぶ。父は小上がりの縁に腰掛け（今の3Dの段差は24cm）',
      '【計算】すべり台を出したままだと、大人が座れるのは北側の帯（奥行き 約85cm）と西側くらい',
    ],
  },
  {   // 12/5 追加：和室（小上がり・戸なし）とリビングをひと続きに使って遊ぶ。ソファは出さない（ふだんの置き方）
    id: 'lplay', name: 'リビングと和室で遊ぶ', fl: 0, view: { p: [895, 615], look: [520, 450], pitch: -22 }, sign: [700, 470, 2.3],
    people: [
      { id: 'k2', at: [388, 420], fl: WA, face: [-1, 0], pose: 'stand', arms: 'work', neck: 0.2, y5: { id: 'k3' } },
      { id: 'mama', at: [505, 405], fl: WA, face: [1, 0.35], pose: 'seiza', arms: 'lap', neck: 0.3 },
      { id: 'papa', at: [630, 545], face: [1, 0], pose: 'longsit', arms: 'back', neck: 0.35, y5: { at: [705, 497], pose: 'kneel', arms: 'play' } },
      { id: 'k3', head: [738, 548], dir: [-1, 0], pose: 'lie_front', surf: 0.016, y5: { id: 'k2', head: [606, 600], dir: [-1, 0], surf: 0 } },
      { id: 'k1', at: [880, 497], face: [-1, 0], pose: 'kneel', arms: 'play', neck: 0.35 },
    ],
    dims: [[318.5, 628, 936, 628, 0.05, '和室＋リビング 約6.2m'], [591.5, 440, 735, 440, 0.3, '約1.4m']],
    notes: [
      '和室（4.5帖・戸なし）とリビングがひと続き。和室の西の壁からテレビの壁まで 約6.2m',
      '【計算】小上がりの縁からローテーブルまで 約1.4m。ここが行き来の通り道で、赤ちゃんのうつぶせ遊び・寝返りの場所にもなる',
      '【仮】置き方は例。娘は和室のおままごと、母は和室から両方を見る、父はリビングの床で赤ちゃんと、息子はローテーブルでブロック（5年後は父と息子でゲーム、娘は床で本、3人目がおままごと）',
    ],
  },
  {
    id: 'tv', name: 'リビングでテレビ', fl: 0, sofa: true, view: { p: [893, 606], look: [700, 470], pitch: -20 }, sign: [760, 515, 2.3],
    people: [
      { id: 'papa', at: [680, 547], face: [1, 0], pose: 'sit', seat: 0.42, lean: -0.22, arms: 'lap' },
      { id: 'mama', at: [680, 483], face: [1, 0], pose: 'sit', seat: 0.42, lean: -0.15, arms: 'cradle', neck: 0.3, y5: { arms: 'lap', neck: 0 } },
      { id: 'k3', hold: 'mama', y5: { at: [772, 445], face: [1, 0], pose: 'longsit', arms: 'back', hold: null } },
      { id: 'k1', at: [772, 562], face: [1, 0], pose: 'longsit', arms: 'back', y5: { at: [585, 520], face: [1, 0], pose: 'sit', seat: WA, arms: 'lap' } },
      { id: 'k2', at: [884, 500], face: [-1, 0], pose: 'stand', arms: 'play', y5: { head: [850, 565], dir: [1, 0], pose: 'lie_front', surf: 0.016, at: null } },
    ],
    dims: [],
    tv: true,
    notes: [
      '2人掛けソファ（幅160cm）に父と母（赤ちゃんを抱っこ）。子どもはラグ（180×140cm）の上。ソファはこの場面の間だけ出す',
      '【計算】ソファに座った目からテレビまで 約2.6m（55インチなら横の視野 約27°）',
      '【計算】ソファの前からテレビの壁まで 約2.2m。間にローテーブル（120×60cm）があり、テーブルと壁の間は 約70cm（テレビは壁掛け。レコーダー・ゲーム機は壁のニッチへ）',
    ],
  },
  {
    id: 'guests', name: '祖父母が来た日（7人で食事）', fl: 0, view: { p: [335, 118], look: [520, 222], pitch: -20 }, sign: [500, 192, 2.1],
    people: [
      DIN({ id: 'papa', ...NCH(441.5) }), DIN({ id: 'g1', ...NCH(501.5) }), DIN({ id: 'mama', ...NCH(561.5) }),
      DIN({ id: 'g2', ...SCH(441.5) }), DIN({ id: 'k1', ...SCH(501.5) }), DIN({ id: 'k2', ...SCH(561.5), seat: 0.55, prop: 'booster', y5: { seat: 0.45, prop: null } }),
      Object.assign({}, BOUNCER, { y5: DIN({ at: [380, 192], face: [1, 0], prop: 'chair' }) }),
    ],
    dims: [[480, 282, 480, 364, 0.3, '約82cm']],
    notes: [
      '【計算】椅子6脚で満席。7人目（赤ちゃん／5年後は3人目）はテーブルの西の端（誕生日席）',
      P1205 ? '【計算】西の端に椅子やバウンサーを置くと、収納(2)の引違い戸の前が 約40cm しか残らない（引戸なので開くが、出し入れはしにくい）' : '【計算】西の端に椅子を置くと、そこから西の壁まで 約40cm',
      '【仮】祖父母の身長は 166・152cm で仮に置いた',
    ],
  },
  {
    id: 'stay', name: '来客が泊まる（和室に布団2組）', fl: WA, hide: ['slide', 'mat', 'kitchen_toy'], view: { p: [690, 600], fl: 0, look: [450, 470], pitch: -30 }, sign: [480, 500, 2.2],
    props: [['futon', 375, 400, 472, 595], ['futon', 482, 400, 579, 595]],
    people: [
      { id: 'g1', head: [423.5, 410], dir: [0, -1], pose: 'lie_back', surf: WA + 0.1 },
      { id: 'g2', head: [530.5, 410], dir: [0, -1], pose: 'lie_back', surf: WA + 0.1 },
      { id: 'mama', at: [628, 412], fl: 0, face: [-1, 0], pose: 'stand' },
    ],
    dims: [[375, 615, 579, 615, 0.42, '布団2組 約2.0m'], [600, 595, 600, 637, 0.3, '約42cm']],
    notes: [
      '来客用マットレス（97×195cm・収納(1)にある2枚）を敷いた。すべり台・おままごとキッチン・マットは片付けた想定で消している',
      '【計算】4.5帖に2組で、残りは足元 約42cm・枕元 約36cm',
      '【推測】和室には戸がないので、LDK の明かりと音がそのまま届く。寝る時間がずれる来客なら、ロールスクリーンなどの仕切りを考える余地あり',
    ],
  },
  P1205 ? {
    id: 'genkan', name: '朝：幼稚園へ出る（玄関）', fl: DOMA, view: { p: [212, 470], fl: 0, look: [60, 380], pitch: -26 }, sign: [90, 380, 2.0],
    people: [
      { id: 'k1', at: [66, 330], face: [0, -1], pose: 'stand', shoes: true, y5: { at: [62, 300] } },
      { id: 'k2', at: [128, P1205B ? 460 : 420], fl: DOMA, face: [-1, 0], pose: 'sit', seat: 0, arms: 'lap', shoes: true, y5: { at: [68, 370], pose: 'stand', arms: 'side' } },
      { id: 'mama', at: [92, P1205B ? 460 : 420], face: [1, 0], pose: 'crouch', arms: 'help', shoes: true },
      { id: 'k3', hold: 'mama', carrier: true, y5: { hold: null, at: [117, 462], face: [0, -1], pose: 'sit', seat: 0, arms: 'lap', shoes: true } },
      { id: 'papa', at: [185, 300], fl: 0, face: [-1, 0.5], pose: 'stand' },
    ],
    dims: P1205B ? [[60, 352, 131.5, 352, 0.95, '通り道 約71cm'], [142, 420, 142, 506, 0.03, '框（手洗いの前まで）約86cm'], [81.5, 500, 136.5, 500, 0.9, '手洗い 幅 約55cm'], [7.5, 280, 136.5, 280, 0.03, '玄関の土間 幅 約129cm']]
      : [[38, 352, 96, 352, 0.95, '約58cm'], [142, 370, 142, 455, 0.03, '框（東）約85cm'], [97, 461, 136.5, 461, 0.03, '框（南）約40cm']],
    notes: P1205B ? [
      '12/5 の改善案＝案E6（12/8 の施主案。玄関の東側はホールの床）：家族用SC の西の壁は 12/16 案（南から靴・外のおもちゃ＋ベビーカー・服の竿2本、上は BBQ）、南東の角（框ぎわ）に手洗い。框は x=136.5 の約1.26m。母がしゃがんで娘に靴をはかせ、息子は先にはいて待つ。父はホールで見送り',
      '【計算】SC の通り道は、服の前から壁まで 約71cm（棚の前は 約83cm）。大人がしゃがむと、横を子どもが通るのは少しきつい',
      '【計算】框は 約1.26m。手洗いの前まで 約86cm あいていて、座って靴をはけるのは子ども2〜3人',
    ] : [
      '12/5 案（上野さん）：家族用シューズクロークで、母がしゃがんで娘に靴をはかせ、息子は先にはいて待つ。赤ちゃんは抱っこ紐。父はホールで見送り',
      '【計算】シューズクロークの通り道は、西の棚とベビーカー（仮置き）の間で 約58cm。大人がしゃがむと、その幅がほぼ埋まる',
      '【計算】框は L 字。東（ホール側）約85cm・南（手洗い側）約40cm。座って靴をはけるのは東側に子ども1〜2人、南側に1人',
    ],
  } : {
    id: 'genkan', name: '朝：幼稚園へ出る（玄関）', fl: DOMA, view: { p: [70, 345], fl: 0, look: [100, 170], pitch: -24 }, sign: [100, 190, 2.0],
    people: [
      { id: 'k1', at: [42, 182], face: [0, -1], pose: 'stand', shoes: true },
      { id: 'k2', at: [120, 236], fl: DOMA, face: [0, -1], pose: 'sit', seat: 0, arms: 'lap', shoes: true, y5: { at: [80, 175], pose: 'stand', arms: 'side' } },
      { id: 'mama', at: [120, 178], face: [0, 1], pose: 'crouch', arms: 'help', shoes: true },
      { id: 'k3', hold: 'mama', carrier: true, y5: { hold: null, at: [120, 236], face: [0, -1], pose: 'sit', seat: 0, arms: 'lap', shoes: true } },
      { id: 'papa', at: [195, 285], fl: 0, face: [-1, -0.6], pose: 'stand' },
    ],
    dims: [[0, 150, 182, 150, 0.95, '1.82m（壁の中心）']],
    notes: [
      '11/27 プラン：玄関の土間（約1.82×0.91m）で、母がしゃがんで娘に靴をはかせ、息子は先にはいて待つ。赤ちゃんは抱っこ紐。父はホールで見送り',
      '【推測】3人が土間に下りると、ほかの人は出入りしにくい（12/5 案と比べてみてください）',
    ],
  },
  {
    id: 'sleep', name: '寝る（2階 洋室3）', fl: F2, view: { p: [700, 338], look: [860, 170], pitch: -30 }, sign: [830, 170, F2 + 2.1],
    people: [
      { id: 'k1', head: [930, 38], dir: [1, 0], pose: 'lie_back', surf: F2 + 0.48, y5: { head: [431, 60], dir: [-1, 0] } },
      { id: 'k2', head: [930, 83], dir: [1, 0], pose: 'lie_back', surf: F2 + 0.48, y5: { head: [534, 614], dir: [0, 1] } },
      { id: 'mama', head: [927, 151], dir: [1, 0], pose: 'lie_back', surf: F2 + 0.48, y5: { head: [927, 165] } },
      { id: 'k3', head: [928, 194], dir: [1, 0], pose: 'lie_back', surf: F2 + 0.48, y5: { head: [927, 60] } },
      { id: 'papa', head: [927, 270], dir: [1, 0], pose: 'lie_back', surf: F2 + 0.48 },
    ],
    dims: [[687.5, 220, 740, 220, F2 + 0.55, '足元 約52cm'], [770, 8, 770, 321, F2 + 0.62, 'ベッド3台 約3.1m']],
    notes: [
      'シングル3台（100×205cm）。息子と娘で1台、母と赤ちゃんで1台、父1台（【仮】「暮らしの動き」と同じ割り当て）',
      '【計算】ベッドの足元（西）の通り道 約52cm（12/5 の最初の案でベッドを東と北の壁に寄せた。壁とのすき間をなくし、子どもが挟まらないように）',
      '5年後：上の2人は洋室1・洋室2のベッド、3人目（5歳）が洋室3',
    ],
  },
];

// ---------------- 小物（場面のときだけ出す）----------------
const PM = { white: mat(0xf7f6f2, 0.35), bowl: mat(0xd9cfc0, 0.5), seat: mat(0x8f9aa6, 0.9), frame: mat(0xc9ccd0, 0.35), wood: mat(0xb08a62, 0.6), futon: mat(0xf2efe8, 0.95), quilt: mat(0x9db0c4, 0.95), pillow: mat(0xf8f7f3, 0.9), strap: mat(0x2f3d52, 0.85) };
function propAt(g, kind, x, y, h, yaw = 0) {
  const o = new THREE.Group(); o.position.set(PX(x), FL1 + h, PZ(y)); o.rotation.y = yaw; g.add(o);
  if (kind === 'booster') { const b = rbox(0.32, 0.1, 0.32, 0.03, PM.seat); b.position.y = 0.05; o.add(b); }
  if (kind === 'plate') {
    const p = mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.015, 24), PM.white); p.position.y = 0.0075; o.add(p);
    const b = mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.05, 18), PM.bowl); b.position.set(0.14, 0.025, -0.04); o.add(b);
  }
  if (kind === 'bouncer') {
    const base = mesh(new THREE.TorusGeometry(0.22, 0.012, 8, 24), PM.frame); base.rotation.x = PI / 2; base.scale.set(0.8, 1.2, 1); base.position.y = 0.012; o.add(base);
    const s = rbox(0.34, 0.05, 0.6, 0.025, PM.seat); s.rotation.x = 0.5; s.position.set(0, 0.17, -0.1); o.add(s);
  }
  if (kind === 'chair') {
    const s = rbox(0.42, 0.04, 0.42, 0.01, PM.wood); s.position.y = 0.43; o.add(s);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const l = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), PM.wood); l.position.set(sx * 0.18, 0.21, sz * 0.18); o.add(l); }
    const bk = rbox(0.42, 0.3, 0.03, 0.01, PM.wood); bk.position.set(0, 0.62, -0.2); o.add(bk);
  }
  return o;
}
function futon(g, x0, y0, x1, y1, h) {   // マットレス（三つ折り）＋まくら＋掛け布団。まくらは北
  const w = (x1 - x0) / 100, d = (y1 - y0) / 100, cx = PX((x0 + x1) / 2), cz = PZ((y0 + y1) / 2);
  const m = rbox(w, 0.1, d, 0.03, PM.futon); m.position.set(cx, FL1 + h + 0.05, cz); g.add(m);
  const p = rbox(w * 0.55, 0.09, 0.3, 0.04, PM.pillow); p.position.set(cx, FL1 + h + 0.13, cz - d / 2 + 0.2); g.add(p);
  const q = rbox(w + 0.04, 0.05, d * 0.62, 0.02, PM.quilt); q.position.set(cx, FL1 + h + 0.33, cz + d / 2 - d * 0.31); g.add(q);
}

// ---------------- 寸法の線・名札 ----------------
function textSprite(lines, o = {}) {
  const fs = o.fs || 34, pad = 14, c = document.createElement('canvas'), g = c.getContext('2d');
  const font = (b) => `${b ? 'bold ' : ''}${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  g.font = font(true); const w = Math.min(1600, Math.ceil(Math.max(...lines.map((t) => g.measureText(t).width))) + pad * 2 + (o.bar ? 12 : 0));
  c.width = w; c.height = lines.length * (fs + 10) + pad * 1.4;
  g.fillStyle = o.bg || 'rgba(255,255,255,0.92)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 14); g.fill();
  if (o.bar) { g.fillStyle = '#' + o.bar.toString(16).padStart(6, '0'); g.fillRect(0, 0, 10, c.height); }
  g.fillStyle = o.fg || '#222'; g.textBaseline = 'top';
  lines.forEach((t, i) => { g.font = font(i === 0); g.fillText(t, pad + (o.bar ? 8 : 0), pad * 0.7 + i * (fs + 10)); });
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: !!o.depth, transparent: true })); s.renderOrder = 40;
  const hgt = o.h || 0.09; s.scale.set(hgt * c.width / c.height, hgt, 1); s.userData.measure = true; return s;
}
const DIMC = 0xff8a3d;
function dimLine(g, x0, y0, x1, y1, h, text) {
  const a = new THREE.Vector3(PX(x0), FL1 + h, PZ(y0)), b = new THREE.Vector3(PX(x1), FL1 + h, PZ(y1));
  const m = new THREE.LineBasicMaterial({ color: DIMC, depthTest: false });
  const dir = b.clone().sub(a).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.04), up = new THREE.Vector3(0, 0.04, 0);
  const pts = [a, b, a.clone().add(up), a.clone().sub(up), b.clone().add(up), b.clone().sub(up), a.clone().add(side), a.clone().sub(side), b.clone().add(side), b.clone().sub(side)];
  const geo = new THREE.BufferGeometry().setFromPoints(pts); geo.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const l = new THREE.LineSegments(geo, m); l.renderOrder = 41; l.userData.measure = true; g.add(l);
  const s = textSprite([text], { bg: 'rgba(255,138,61,0.95)', fg: '#fff', h: 0.12 }); s.position.copy(a).add(b).multiplyScalar(0.5).add(new THREE.Vector3(0, 0.07, 0)); g.add(s);
}

// ---------------- 置く ----------------
const st = { scene: null, mode: 'move', names: true, dims: true, eyeOf: null, root: null, figs: {}, hidden: [], sofaWas: null, sign: null };
try { const s = JSON.parse(localStorage.getItem('ppl_u') || 'null'); if (s) { st.mode = AGE[s.mode] ? s.mode : 'move'; st.names = s.names !== false; st.dims = s.dims !== false; } } catch (e) { /* 既定のまま */ }
const save = () => { try { localStorage.setItem('ppl_u', JSON.stringify({ mode: st.mode, names: st.names, dims: st.dims })); } catch (e) { /* 保存できなくてもよい */ } };
const inval = () => { const d = window._dbg; d && d.ext && d.ext.invalidate && d.ext.invalidate(); };

function specsOf(sc) {   // 年齢の設定（5年後）を当てた人の一覧
  const out = [];
  for (const p0 of sc.people) {
    let p = p0;
    if (st.mode === 'y5' && 'y5' in p0) { if (p0.y5 === null) continue; p = Object.assign({}, p0, p0.y5); }
    out.push(p);
  }
  return out;
}
function clearScene() {
  const d = window._dbg;
  if (st.root) { st.root.parent && st.root.parent.remove(st.root); st.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map) o.material.map.dispose(); }); }
  st.root = null; st.figs = {}; st.sign = null;
  for (const g of st.hidden) g.visible = !g.userData.mvHidden; st.hidden = [];   // 「家具を動かす」で消した物は消したまま
  if (st.sofaWas !== null && window._sofa) { window._sofa.set(st.sofaWas); st.sofaWas = null; }
  if (d) inval();
}
function tvX() {   // テレビの前の面（x cm）。見つからなければ 940
  const d = window._dbg; let x = null;
  d && d.rig.traverse((o) => { if (o.isMesh && o.material && o.material.name === 'tv') { const b = new THREE.Box3().setFromObject(o); x = (Math.min(b.min.x, b.max.x)) * 100 + 477.75; } });
  return x ?? 940;
}
function place(sc) {
  const d = window._dbg; if (!d || !d.furn) return false;
  clearScene(); if (!sc) { updateUI(); return true; }
  const root = new THREE.Group(); root.name = 'people'; d.furn.add(root); st.root = root;
  const specs = specsOf(sc), byId = {};
  // 小物
  for (const pr of sc.props || []) if (pr[0] === 'futon') futon(root, pr[1], pr[2], pr[3], pr[4], sc.fl);
  for (const id of sc.hide || []) { const u = window._store && window._store.byId[id]; if (u && u.group && u.group.visible) { u.group.visible = false; st.hidden.push(u.group); } }
  if (sc.sofa && window._sofa) { st.sofaWas = window._sofa.get(); window._sofa.set(true); }
  // 人
  for (const s of specs) {
    const P = person(s.id, st.mode); if (!P) continue;
    if (s.hold) { byId[s.id] = { s, P }; continue; }   // 抱っこは後で
    const J = build(P); const fl = s.fl ?? sc.fl;
    if (s.shoes) J.feet.forEach((f) => { f.material = mat(SHOE, 0.6); });
    let x, y, yaw;
    const py = pose(J, s.pose, { seat: s.seat != null ? s.seat - fl : 0, surf: s.surf != null ? s.surf - fl : 0, arms: s.arms, lean: s.lean, neck: s.neck, turn: s.turn });
    if (s.head) {   // 寝ている：頭のてっぺんから股関節の位置を出す
      const [dx, dy] = s.dir, k = Math.hypot(dx, dy), L = (J.D.H - J.D.L) * 100;
      x = s.head[0] - dx / k * L; y = s.head[1] - dy / k * L; yaw = yawOf(dx, dy) + J.lyingYaw;
    } else { [x, y] = s.at; yaw = yawOf(s.face[0], s.face[1]); }
    J.root.position.set(PX(x), FL1 + fl, PZ(y)); J.root.rotation.y = yaw; root.add(J.root);
    J.py = py; st.figs[s.id] = J; byId[s.id] = { s, P, J };
    if (s.prop === 'booster') propAt(root, 'booster', x, y + (s.face[1] > 0 ? 5 : -5), 0.45);
    if (s.prop === 'bouncer') propAt(root, 'bouncer', x + 8, y, fl, yaw);
    if (s.prop === 'chair') propAt(root, 'chair', x - 4, y, fl, yaw);
    if (s.pose === 'sit' && s.arms === 'table') propAt(root, 'plate', x + s.face[0] * 30, y + s.face[1] * 30, 0.72);
  }
  // 抱っこ（横抱き／抱っこ紐）
  for (const id in byId) {
    const { s, P } = byId[id]; if (!s.hold) continue;
    const H = st.figs[s.hold]; if (!H) continue;
    const J = build(P), D = J.D, Hd = H.D;
    const g = new THREE.Group(); H.spine.add(g); g.add(J.root);
    if (s.carrier) {   // 抱っこ紐：母の胸に向き合ってしがみつく
      pose(J, 'sit', { seat: 0.0, arms: 'play' }); J.body.position.y = 0;
      for (let i = 0; i < 2; i++) { J.hip[i].rotation.set(-1.25, 0, (i ? -1 : 1) * 0.55); J.kn[i].rotation.x = 1.5; J.an[i].rotation.x = 0; }
      J.root.rotation.y = PI; g.position.set(0, H.chH - (D.H - D.L) + 0.02, Hd.chD / 2 + D.chD / 2);
      const strap = rbox(D.shW * 1.05, (D.H - D.L) * 0.6, 0.02, 0.01, PM.strap); strap.position.set(0, H.chH - (D.H - D.L) * 0.55, Hd.chD / 2 + D.chD + 0.01); H.spine.add(strap);
    } else {           // 横抱き：頭は母の左腕の側
      pose(J, 'lie_back', { surf: 0 }); J.body.position.y = 0;
      J.root.rotation.set(0, -PI / 2, 0); J.body.rotation.x = -PI / 2 + 0.45;
      g.position.set(-(D.H - 2 * D.L) / 2, H.chH * 0.38, Hd.chD / 2 + D.chD * 0.55);
    }
    st.figs[id] = J; J.held = true;
  }
  // 名札（名前と身長）
  root.updateMatrixWorld(true);
  for (const id in st.figs) {
    const J = st.figs[id], P = J.p, b = new THREE.Box3().setFromObject(J.root);
    const s = textSprite([`${P.name}${P.age < 20 ? '（' + (P.age < 1 ? '6か月' : P.age + '歳') + '）' : ''}`, `${P.H}cm`], { bar: P.col, fs: 30, h: 0.17 });
    s.position.set((b.min.x + b.max.x) / 2, b.max.y + 0.16, (b.min.z + b.max.z) / 2); root.worldToLocal(s.position);
    s.userData.nameTag = true; s.visible = st.names; root.add(s);
  }
  // 寸法
  const dg = new THREE.Group(); dg.name = 'pplDims'; dg.visible = st.dims; root.add(dg);
  for (const dm of sc.dims) dimLine(dg, ...dm);
  if (sc.tv) { const tx = tvX(); dimLine(dg, 664, 515, tx, 515, 1.08, '座った目→テレビ 約' + ((tx - 664) / 100).toFixed(1) + 'm'); }
  // VR 用の看板（場面の名前と見どころ）。VR の間だけ出す
  const sg = textSprite([sc.name + '（Aで次の場面）', ...sc.notes.filter((t) => t.startsWith('【計算】')).map((t) => t.replace('【計算】', '').slice(0, 46))], { fs: 30, h: 0.075 * (1 + sc.notes.filter((t) => t.startsWith('【計算】')).length) * 0.85, depth: true });
  sg.position.set(PX(sc.sign[0]), FL1 + sc.sign[2], PZ(sc.sign[1])); sg.visible = !!(d.renderer && d.renderer.xr.isPresenting); root.add(sg); st.sign = sg;
  inval(); updateUI(); return true;
}

// ---------------- 見る位置・目線 ----------------
function viewScene() {
  const d = window._dbg, sc = st.scene; if (!d || !sc) return;
  setEye(null);
  if (!d.inside.on) d.enterInside();
  const v = sc.view, fl = v.fl ?? sc.fl, [lx, ly] = v.look;
  d.camera.position.set(PX(v.p[0]), FL1 + fl + 1.5, PZ(v.p[1]));
  d.inside.yaw = d.heading(new THREE.Vector3(lx - v.p[0], 0, ly - v.p[1]));
  d.inside.pitch = THREE.MathUtils.degToRad(v.pitch);
  const vn = document.querySelector('#vpname'); if (vn) vn.textContent = sc.name + '・立った目線（1.5m）';
  inval();
}
function setEye(id) {
  const d = window._dbg; if (!d) return;
  if (st.eyeOf && st.figs[st.eyeOf]) st.figs[st.eyeOf].root.visible = true;
  st.eyeOf = null; if (!id || !st.figs[id]) { refreshEyeSel(); return; }
  const J = st.figs[id];
  if (!d.inside.on) d.enterInside();
  st.root.updateMatrixWorld(true);
  const p = new THREE.Vector3(); J.eye.getWorldPosition(p);
  const q = new THREE.Quaternion(); J.head.getWorldQuaternion(q);
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  d.rig.worldToLocal(p);
  d.camera.position.copy(p);
  d.inside.yaw = d.heading(new THREE.Vector3(f.x, 0, f.z).lengthSq() < 1e-4 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(f.x, 0, f.z));
  d.inside.pitch = clamp(Math.asin(clamp(f.y, -1, 1)), -1.2, 1.2);
  J.root.visible = false; st.eyeOf = id;
  const P = J.p, eyeH = p.y - FL1 - ((st.scene.people.find((s) => s.id === id) || {}).fl ?? st.scene.fl);
  const vn = document.querySelector('#vpname'); if (vn) vn.textContent = `${P.name}（${P.H}cm）の目線・目の高さ 床から約${eyeH.toFixed(2)}m`;
  refreshEyeSel(); inval();
}

// ---------------- VR：A ボタンで次の場面へ（その場面を見る位置に移す）----------------
function next() {
  const i = st.scene ? SCENES.indexOf(st.scene) : -1, sc = SCENES[i + 1] || null;
  set(sc ? sc.id : null);
  const d = window._dbg;
  if (sc && d && d.renderer.xr.isPresenting && d.placeAtHead) {
    const v = sc.view, fl = v.fl ?? sc.fl;
    d.placeAtHead(new THREE.Vector3(PX(v.p[0]), 0, PZ(v.p[1])), new THREE.Vector3(v.look[0] - v.p[0], 0, v.look[1] - v.p[1]).normalize(), -(FL1 + fl));
  }
  return sc;
}
function set(id) {
  st.scene = SCENES.find((s) => s.id === id) || null; setEye(null);
  if (!place(st.scene)) { const t = setInterval(() => { if (place(st.scene)) clearInterval(t); }, 400); }
}

// ---------------- 画面 ----------------
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }
function noteHTML(sc) {
  if (!sc) return '家族の人形を、場面ごとに置きます。身長・座った高さ・通り道の幅で、部屋の大きさと暮らし方を確かめる用です。';
  const ppl = specsOf(sc).map((s) => person(s.id, st.mode)).map((P) => `${P.name}${P.age < 20 ? '（' + (P.age < 1 ? '6か月' : P.age + '歳') + '）' : ''} ${P.H}cm`).join('・');
  return `<b>${sc.name}</b><br>${ppl}<br>` + sc.notes.map((t) => '・' + t).join('<br>');
}
function eyeOptions() {
  const sc = st.scene; if (!sc) return '<option value="">（場面を選ぶと出ます）</option>';
  return '<option value="">場面の全体を見る</option>' + Object.keys(st.figs).filter((id) => !st.figs[id].held).map((id) => `<option value="${id}">${st.figs[id].p.name}の目線</option>`).join('');
}
function refreshEyeSel() { document.querySelectorAll('.ppleye').forEach((s) => { s.innerHTML = eyeOptions(); s.value = st.eyeOf || ''; }); }
function updateUI() {
  document.querySelectorAll('#pplrow button').forEach((b) => b.classList.toggle('on', (b.dataset.ppl || null) === (st.scene ? st.scene.id : null)));
  document.querySelectorAll('#pplage button').forEach((b) => b.classList.toggle('on', b.dataset.age === st.mode));
  document.querySelectorAll('.pplsel').forEach((s) => { s.value = st.scene ? st.scene.id : ''; });
  const n = document.querySelector('#pplnote'); if (n) n.innerHTML = noteHTML(st.scene);
  const vb = document.querySelector('#pplview'); if (vb) vb.style.display = st.scene ? '' : 'none';
  refreshEyeSel();
}
function buildUI() {
  const pn = document.querySelector('#plannote'); if (!pn || document.querySelector('#pplrow')) return;
  const sec = el(`<div>
    <div class="lbl">暮らしのイメージ（人を出す）</div>
    <div class="row" id="pplrow" style="flex-wrap:wrap"><button data-ppl="">なし</button>${SCENES.map((s) => `<button data-ppl="${s.id}">${s.name}</button>`).join('')}</div>
    <div class="row" id="pplage">${Object.entries(AGE).map(([k, a]) => `<button data-age="${k}">${a.label}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="pplnames">名前と身長を出す</label>
    <label class="chk"><input type="checkbox" id="ppldims">大事な寸法（通り道の幅など）を出す</label>
    <div class="row" style="font-size:14px;align-items:center;gap:6px">身長　父 <input id="pplhp" type="number" min="120" max="210" style="width:4.6em;font:inherit"> cm　母 <input id="pplhm" type="number" min="120" max="210" style="width:4.6em;font:inherit"> cm</div>
    <p class="sub" id="pplnote" style="margin:4px 0 0"></p>
    <div class="row" id="pplview"><button class="go" id="pplgo">この場面を中から見る</button><select class="ppleye" style="font:inherit;font-size:14px;border-radius:10px;padding:6px"></select></div>
    <p class="sub" style="margin:2px 0 0">Quest では A ボタンで場面を順に切り替え（その場面を見る位置へ移動）。子どもの身長は年齢の平均くらいの目安。</p>
  </div>`);
  pn.after(sec);
  sec.querySelectorAll('#pplrow button').forEach((b) => { b.onclick = () => set(b.dataset.ppl || null); });
  sec.querySelectorAll('#pplage button').forEach((b) => { b.onclick = () => { st.mode = b.dataset.age; save(); set(st.scene ? st.scene.id : null); }; });
  const nm = sec.querySelector('#pplnames'), dm = sec.querySelector('#ppldims');
  nm.checked = st.names; dm.checked = st.dims;
  nm.onchange = () => { st.names = nm.checked; save(); st.root && st.root.traverse((o) => { if (o.userData.nameTag) o.visible = st.names; }); inval(); };
  dm.onchange = () => { st.dims = dm.checked; save(); const g = st.root && st.root.getObjectByName('pplDims'); if (g) g.visible = st.dims; inval(); };
  const hp = sec.querySelector('#pplhp'), hm = sec.querySelector('#pplhm');
  hp.value = parentH.papa; hm.value = parentH.mama;
  const onH = () => { const a = +hp.value, b = +hm.value; if (a >= 120 && a <= 210 && b >= 120 && b <= 210) { parentH = { papa: a, mama: b }; try { localStorage.setItem('ppl_h_u2', JSON.stringify(parentH)); } catch (e) { /* なくてもよい */ } set(st.scene ? st.scene.id : null); } };
  hp.onchange = onH; hm.onchange = onH;
  sec.querySelector('#pplgo').onclick = viewScene;
  // 中から見る（下の板）：場面と目線を選ぶ
  const bar = document.querySelector('#bar'); if (bar) {
    const row = el(`<div class="row"><span class="grp"><span>人</span><select class="pplsel" style="font-size:14px;padding:6px;max-width:46vw"><option value="">なし</option>${SCENES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</select></span>
      <select class="ppleye" style="font-size:14px;padding:6px;max-width:40vw"></select></div>`);
    const sr = bar.querySelector('#seeinfo'); sr ? bar.insertBefore(row, sr) : bar.append(row);
    row.querySelector('.pplsel').onchange = (e) => { set(e.target.value || null); if (st.scene) viewScene(); };
  }
  document.querySelectorAll('.ppleye').forEach((s) => { s.onchange = () => { if (s.value) setEye(s.value); else viewScene(); }; });
  updateUI();
}

// 「暮らしの動き」を開いている間は隠す（人形が重なるので）。VR の看板は VR の間だけ
setInterval(() => {
  const d = window._dbg; if (!st.root || !d) return;
  const simOpen = !!(window._sim && window._sim.isOpen && window._sim.isOpen()), vis = !simOpen;
  if (st.root.visible !== vis) { st.root.visible = vis; inval(); }
  const xr = !!d.renderer.xr.isPresenting; if (st.sign && st.sign.visible !== xr) { st.sign.visible = xr; inval(); }
}, 500);
{ const t = setInterval(() => { if (document.querySelector('#plannote')) { buildUI(); clearInterval(t); } }, 300); }

window._people = { set, next, viewScene, setEye, current: () => st.scene, SCENES, st, build, pose, dims };
