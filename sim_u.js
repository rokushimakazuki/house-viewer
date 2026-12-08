// 暮らしの動きのシミュレーション（11/27）。家族5人が平日の朝・夜にどこをどう歩くかを、3D の中で再生する。
// 位置は平面図の cm（原点＝建物の北西の角）、高さ h は 1階の床からの m。u.html の window._dbg を使う。
// 時間割は 11/27 に六嶋さんから聞いた平日の流れ。聞いていない所（子どもの起床・お風呂の時刻など）は推測で入れてあり、画面に【推測】と出す。
import * as THREE from 'three';

const PX = (x) => (x - 477.75) / 100, PZ = (y) => (y - 409.5) / 100;
const FL2 = 3.0;

// ---- 歩ける所（点）と、つながり（線）----
const N = {
  // 外・玄関
  road: [140, -110, -0.59, '北の道路'], bike: [470, -75, -0.59, '自転車置き場（北）'], porch_o: [60, -30, -0.59, 'ポーチの外'],
  porch: [95, 70, -0.35, 'ポーチ'], genkan: [95, 185, -0.12, '玄関'], shoecl: [245, 110, -0.12, 'シューズクローク'],
  // 1階
  hall_n: [110, 280, 0, 'ホール'], hall_m: [110, 390, 0, 'ホール'], tearai: [100, 407, 0, '手洗い'], hall_s: [180, 500, 0, 'ホール'],
  toil1_d: [125, 500, 0, '1階トイレの前'], toil1: [75, 500, 0, '1階トイレ'], under: [180, 590, 0, '階段下'], shosai: [110, 720, 0, '書斎'],
  ldk_door: [235, 305, 0, 'LDK の入口'], ldk_w: [290, 320, 0, 'LDK'], ldk_c: [600, 320, 0, 'LDK'],
  isl_w: [385, 205, 0, 'ダイニング'], aisle_w: [450, 60, 0, 'キッチン'], kitchen: [720, 115, 0, 'キッチン'], fridge: [905, 115, 0, '冷蔵庫'],
  dining: [500, 300, 0, 'ダイニング'], sofa: [700, 515, 0, 'ソファ'], washitsu_e: [600, 470, 0, 'リビング'], washitsu: [470, 500, 0.24, '和室'],
  // 階段（東の列を南へ → 回り段 → 西の列を北へ）
  stair_b: [273, 362, 0, '階段'], s8: [273, 540, 1.5, '階段'], w1: [273, 600, 1.9, '階段'], w2: [180, 600, 2.3, '階段'], s13: [182, 548, 2.65, '階段'],
  // 2階
  top: [182, 495, FL2, '2階の廊下'], c1: [182, 410, FL2, '2階の廊下'], c2: [182, 320, FL2, '2階の廊下'], c3: [280, 320, FL2, '2階の廊下'],
  c4: [455, 320, FL2, '2階の廊下'], c5: [640, 320, FL2, '2階の廊下'],
  senmen_o: [150, 320, FL2, '洗面所'], senmen: [85, 282, FL2, '洗面所'], datsui_d: [135, 195, FL2, '脱衣所'], datsui: [135, 110, FL2, '脱衣所'],
  bath_d: [185, 140, FL2, '浴室の入口'], bath: [250, 95, FL2, '浴室'],
  toil2_d: [278, 285, FL2, '2階トイレの前'], toil2: [335, 227, FL2, '2階トイレ'],
  yo2_d: [455, 280, FL2, '洋室2'], yo2: [520, 160, FL2, '洋室2'], yo2_chest: [550, 200, FL2, '洋室2（子どもの服）'],
  yo3_d: [690, 316, FL2, '洋室3'], yo3: [710, 200, FL2, '洋室3（寝室）'],
  bed1: [767, 60, FL2 + 0.45, '洋室3（寝室）'], bed2: [767, 165, FL2 + 0.45, '洋室3（寝室）'], bed3: [767, 270, FL2 + 0.45, '洋室3（寝室）'],   // 足元の位置（まくらは東）。12/5 ベッドを東と北の壁へ寄せた
  yo1_d: [360, 350, FL2, '洋室1'], yo1: [450, 470, FL2, '洋室1'],
  laundry_d: [140, 500, FL2, 'ランドリー'], laundry: [100, 420, FL2, 'ランドリー'], wic_d: [95, 560, FL2, 'WIC'], wic: [90, 700, FL2, 'WIC'],
};
const E = `road-porch_o porch_o-porch bike-porch_o bike-road porch-genkan genkan-shoecl genkan-hall_n hall_n-hall_m hall_m-tearai hall_m-hall_s
  hall_s-toil1_d toil1_d-toil1 hall_s-under under-shosai hall_n-ldk_door ldk_door-ldk_w ldk_w-stair_b ldk_w-ldk_c ldk_w-isl_w isl_w-aisle_w
  aisle_w-kitchen kitchen-fridge isl_w-dining ldk_c-dining ldk_c-sofa ldk_c-washitsu_e washitsu_e-washitsu washitsu_e-sofa
  stair_b-s8 s8-w1 w1-w2 w2-s13 s13-top top-c1 c1-c2 c2-senmen_o senmen_o-senmen senmen-datsui_d datsui_d-datsui datsui-bath_d bath_d-bath
  c2-c3 c3-toil2_d toil2_d-toil2 c3-c4 c4-yo2_d yo2_d-yo2 yo2-yo2_chest c4-c5 c5-yo3_d yo3_d-yo3 yo3-bed1 yo3-bed2 yo3-bed3
  c3-yo1_d yo1_d-yo1 top-laundry_d laundry_d-laundry laundry-wic_d wic_d-wic`.trim().split(/\s+/).map((e) => e.split('-'));
const PLANQ = new URLSearchParams(location.search).get('plan') || '', P1205 = PLANQ === '1205' || PLANQ === '1205b', P1205B = PLANQ === '1205b';   // 上野さんの 12/5 案（?plan=1205）
if (P1205) {   // 12/5 案：家族用シューズクローク → L 字の框で上がる → 手洗い／ホール
  Object.assign(N, {
    porch: [110, 70, -0.35, 'ポーチ'], genkan: [P1205B ? 72 : 110, P1205B ? 215 : 177, -0.12, '玄関'], shoecl: [70, 330, -0.12, 'シューズクローク'], sc_s: [100, 425, -0.12, 'シューズクローク'],
    hall_n: [182, 285, 0, 'ホール'], hall_m: [182, 390, 0, 'ホール'], tearai: [100, 500, 0, '手洗い'], hall_s: [182, 500, 0, 'ホール'],
    toil1_d: [175, 591, 0, '1階トイレの前'], toil1: [75, 591, 0, '1階トイレ'], under: [190, 612, 0, '階段下'],
  });
  for (let i = E.length - 1; i >= 0; i--) if (E[i].join('-') === 'hall_m-tearai') E.splice(i, 1);
  E.push(['shoecl', 'sc_s'], ['sc_s', 'tearai'], ['sc_s', 'hall_m'], ['tearai', 'hall_s']);   // 框は L 字（南の y=455 と東の x=136.5）
  if (P1205B) Object.assign(N, {   // 案E6：手洗いは SC の南東の角（土間で洗う）。框は x=136.5 の y420〜546
    shoecl: [90, 340, -0.12, 'シューズクローク'], sc_s: [95, 470, -0.12, 'シューズクローク'], tearai: [109, 492, -0.12, '手洗い'],
  });
}
const STAIR = new Set(['stair_b', 's8', 'w1', 'w2', 's13', 'top']);
const SMALL = { toil1: '1階トイレ', toil2: '2階トイレ', senmen: '2階の洗面所', datsui: '脱衣所', bath: '浴室', tearai: '1階の手洗い', genkan: '玄関', shoecl: 'シューズクローク' };
const ADJ = {};
const dist3 = (a, b) => { const p = N[a], q = N[b]; return Math.hypot((p[0] - q[0]) / 100, (p[1] - q[1]) / 100, (p[2] - q[2]) * 1.5); };
for (const [a, b] of E) { (ADJ[a] ||= []).push(b); (ADJ[b] ||= []).push(a); }
function route(a, b) {   // いちばん短い道（ダイクストラ）
  if (a === b) return [a];
  const D = { [a]: 0 }, P = {}, open = new Set([a]);
  while (open.size) {
    let u = null; for (const k of open) if (u === null || D[k] < D[u]) u = k;
    open.delete(u); if (u === b) break;
    for (const v of ADJ[u] || []) { const nd = D[u] + dist3(u, v); if (D[v] === undefined || nd < D[v]) { D[v] = nd; P[v] = u; open.add(v); } }
  }
  const r = [b]; while (r[0] !== a) { const p = P[r[0]]; if (!p) return [a, b]; r.unshift(p); }
  return r;
}

// ---- 家族と時間割 ----
// 時間割の1行：[出発する時刻, 行き先, していること, いっしょに動く組（同じ組なら同じ部屋にいても混雑にしない）]
// 行き先 'mom' は「お母さんに抱っこ」
const PEOPLE = [
  { id: 'papa', name: '父（31）', col: 0x3f6fb0, h: 1.65, v: 1.15 },
  { id: 'mama', name: '母（32）', col: 0xd05a5a, h: 1.55, v: 1.1 },
  { id: 'k1', name: '息子（4）', col: 0xe89a20, h: 1.03, v: 0.85 },
  { id: 'k2', name: '娘（2）', col: 0x4aa060, h: 0.86, v: 0.7 },
  { id: 'baby', name: '赤ちゃん（0）', col: 0xe880b0, h: 0.6, v: 1.1, baby: true },
];
const SCEN = {
  am: {
    name: '平日の朝（6:00〜8:45）', t0: '06:00', t1: '08:45',
    papa: [['06:00', 'bed3', '寝ている'], ['06:40', 'toil2', 'トイレ'], ['06:44', 'senmen', '歯みがき・ひげそり'], ['06:53', 'wic', '着替え'], ['07:01', 'dining', '朝ごはん', 'eat'],
      ['07:18', 'toil1', 'トイレ'], ['07:22', 'shoecl', '靴・かばん'], ['07:26', 'genkan', 'いってきます'], ['07:28', 'road', '出発（駅へ）']],
    mama: [['06:00', 'bed2', '寝ている'], ['06:05', 'toil2', 'トイレ'], ['06:09', 'senmen', '洗顔'], ['06:15', 'wic', '着替え'], ['06:21', 'laundry', '洗濯機を回す'],
      ['06:25', 'kitchen', '朝ごはんの準備'], ['06:37', 'yo3', '子どもを起こす', 'wake'], ['06:42', 'toil2', '息子のトイレに付きそう', 'k1t'], ['06:47', 'kitchen', '朝ごはんの仕上げ'],
      ['07:02', 'dining', '子どもと朝ごはん', 'eat'], ['07:30', 'kitchen', '片付け'], ['07:55', 'yo2_chest', '子どもの着替え', 'dress'], ['08:07', 'senmen', '子どもの歯みがき', 'teeth'],
      ['08:15', 'shoecl', 'くつ・帽子・かばん', 'shoes'], ['08:24', 'bike', '自転車に乗せる', 'bike'], ['08:30', 'road', '幼稚園へ出発', 'bike']],
    k1: [['06:00', 'bed1', '寝ている'], ['06:39', 'yo3', '起きる', 'wake'], ['06:42', 'toil2', 'トイレ', 'k1t'], ['06:47', 'washitsu', '和室で遊ぶ', 'kplay'], ['07:02', 'dining', '朝ごはん', 'eat'],
      ['07:30', 'washitsu', '和室で遊ぶ', 'kplay'], ['07:55', 'yo2_chest', '着替え', 'dress'], ['08:07', 'senmen', '歯みがき', 'teeth'], ['08:12', 'toil1', 'トイレ'], ['08:16', 'shoecl', 'くつをはく', 'shoes'],
      ['08:24', 'bike', '自転車', 'bike'], ['08:30', 'road', '幼稚園へ', 'bike']],
    k2: [['06:00', 'bed1', '寝ている'], ['06:39', 'yo3', '起きる', 'wake'], ['06:44', 'washitsu', '和室で遊ぶ', 'kplay'], ['07:02', 'dining', '朝ごはん', 'eat'], ['07:30', 'washitsu', '和室で遊ぶ', 'kplay'],
      ['07:55', 'yo2_chest', '着替え・おむつ', 'dress'], ['08:07', 'senmen', '歯みがき', 'teeth'], ['08:16', 'shoecl', 'くつをはく', 'shoes'], ['08:24', 'bike', '自転車', 'bike'], ['08:30', 'road', '幼稚園へ（いっしょに）', 'bike']],
    baby: [['06:00', 'bed2', '寝ている'], ['06:37', 'mom', 'ママに抱っこ']],
    guess: ['子どもが起きたら母が2階へ迎えに行く（6:37）', '起きてから朝ごはんまで、子どもは和室で遊ぶ', '父のトイレ・洗面の順番', '着替えと歯みがきは2階（洋室2・洗面所）', '2歳の子もいっしょに自転車で出る', '0歳は母が抱っこ'],
  },
  pm: {
    name: '平日の夜（17:15〜23:10）', t0: '17:15', t1: '23:10',
    papa: [['17:15', 'road', '会社から帰宅中'], ['18:28', 'genkan', 'ただいま'], ['18:30', 'shoecl', '靴・かばん'], ['18:32', 'tearai', '手洗い・うがい'], ['18:35', 'wic', '部屋着に着替え'],
      ['18:42', 'dining', '夕ごはん'], ['19:00', 'datsui', 'お風呂へ'], ['19:03', 'bath', 'お風呂'], ['19:18', 'datsui', '体をふく'], ['19:23', 'senmen', 'ドライヤー'],
      ['19:30', 'washitsu', '子どもと遊ぶ', 'play'], ['20:08', 'kitchen', '片付け・明日の準備'], ['20:35', 'shosai', '書斎で用事'], ['21:00', 'sofa', '夫婦の時間', 'couple'],
      ['22:00', 'sofa', 'ひとりの時間'], ['22:50', 'senmen', '歯みがき'], ['22:55', 'toil2', 'トイレ'], ['23:00', 'bed3', '寝る']],
    mama: [['17:15', 'kitchen', '夕ごはんの準備'], ['17:30', 'dining', '子どもと夕ごはん', 'eat'], ['17:52', 'datsui', 'お風呂の準備', 'kbath'], ['17:55', 'bath', '子ども2人とお風呂', 'kbath'],
      ['18:12', 'datsui', '体をふく・パジャマ', 'kbath'], ['18:20', 'senmen', 'ドライヤー', 'kbath'], ['18:28', 'kitchen', '夫の夕ごはんの用意'], ['19:00', 'sofa', '子どもと過ごす', 'tv'],
      ['19:40', 'laundry', '洗濯物を取り出す'], ['19:47', 'wic', '服をしまう'], ['20:00', 'kitchen', '片付け'], ['20:12', 'senmen', '子どもの歯みがき', 'teeth'],
      ['20:22', 'bed2', '寝かしつけ', 'sleep'], ['21:00', 'sofa', '夫婦の時間', 'couple'], ['22:00', 'senmen', '歯みがき'], ['22:06', 'toil2', 'トイレ'], ['22:10', 'bed2', '寝る']],
    k1: [['17:15', 'washitsu', '和室で遊ぶ'], ['17:30', 'dining', '夕ごはん', 'eat'], ['17:52', 'datsui', 'お風呂へ', 'kbath'], ['17:55', 'bath', 'お風呂', 'kbath'], ['18:12', 'datsui', 'パジャマ', 'kbath'],
      ['18:20', 'senmen', 'ドライヤー', 'kbath'], ['18:28', 'sofa', 'テレビ・遊ぶ', 'tv'], ['19:30', 'washitsu', 'パパと遊ぶ', 'play'], ['20:12', 'senmen', '歯みがき', 'teeth'],
      ['20:17', 'toil2', 'トイレ'], ['20:22', 'bed1', '寝る（寝かしつけ）', 'sleep']],
    k2: [['17:15', 'washitsu', '和室で遊ぶ'], ['17:30', 'dining', '夕ごはん', 'eat'], ['17:52', 'datsui', 'お風呂へ', 'kbath'], ['17:55', 'bath', 'お風呂', 'kbath'], ['18:12', 'datsui', 'パジャマ・おむつ', 'kbath'],
      ['18:20', 'senmen', 'ドライヤー', 'kbath'], ['18:28', 'sofa', 'テレビ・遊ぶ', 'tv'], ['19:30', 'washitsu', 'パパと遊ぶ', 'play'], ['20:12', 'senmen', '歯みがき', 'teeth'], ['20:22', 'bed1', '寝る（寝かしつけ）', 'sleep']],
    baby: [['17:15', 'mom', 'ママに抱っこ'], ['17:52', 'datsui', '脱衣所のバウンサーで待つ（母が入浴中）', 'kbath'], ['18:20', 'mom', 'ママに抱っこ'], ['20:22', 'bed2', '寝る', 'sleep']],
    guess: ['子どものお風呂 17:55〜18:10（順番が逆の日もある）', '父の 20:35〜21:00 は書斎', '母の入浴中、0歳は脱衣所で待つ', '洗濯物は夜に取り出して WIC へしまう', '寝る場所は全員 洋室3'],
  },
};
// ---- シーン（時間割の中から、見る場面を決めて見る）----
// who＝最初に追いかける人。look＝その場面で見るポイント
const SCENES = [
  { id: 'am', sc: 'am', name: '朝の通し（6:00〜8:45）', all: true },
  { id: 'wake', sc: 'am', t0: '06:35', t1: '07:04', name: '朝：起きてから朝ごはんまで', who: 'mama', look: '2階のトイレ・洗面所の順番。母が子どもを起こしに2階へ上がり、また1階へ下りる' },
  { id: 'papaout', sc: 'am', t0: '07:15', t1: '07:31', name: '朝：父の出発', who: 'papa', look: '1階トイレ→シューズクローク→玄関。朝ごはん中の家族の横を通る' },
  { id: 'kinder', sc: 'am', t0: '07:53', t1: '08:33', name: '朝：幼稚園の送り出し', who: 'mama', look: '2階で着替え・歯みがき→1階で靴→北の自転車。母が子ども3人を連れて階段を上り下りする' },
  { id: 'pm', sc: 'pm', name: '夜の通し（17:15〜23:10）', all: true },
  { id: 'bath', sc: 'pm', t0: '17:28', t1: '18:30', name: '夜：夕ごはん→子どもとお風呂', who: 'mama', look: 'ダイニングから2階の浴室へ。母の入浴中、赤ちゃんは脱衣所で待つ' },
  { id: 'home', sc: 'pm', t0: '18:25', t1: '18:46', name: '夜：父の帰宅', who: 'papa', look: '道路→玄関→手洗い→2階で着替え→ダイニング。冬は真っ暗な中を帰ってくる' },
  { id: 'sleep', sc: 'pm', t0: '20:05', t1: '20:30', name: '夜：歯みがき→寝かしつけ', who: 'mama', look: '2階の洗面所・トイレ→寝室。下の階では父が片付け' },
  { id: 'late', sc: 'pm', t0: '21:55', t1: '23:05', name: '夜：夫婦の時間→寝る', who: 'papa', look: 'ソファから2階へ。子どもが寝ている寝室の前の廊下を、暗い中で通る' },
];
// 照明・スイッチを考えるときの「場所」のまとまり（歩く点 → 場所の名前）
const AREA = { ldk_door: 'LDK', ldk_w: 'LDK', ldk_c: 'LDK', isl_w: 'LDK', aisle_w: 'LDK', kitchen: 'LDK', fridge: 'LDK', dining: 'LDK', sofa: 'LDK', washitsu_e: 'LDK',
  toil1_d: 'ホール', tearai: 'ホール', under: 'ホール', hall_n: 'ホール', hall_m: 'ホール', hall_s: 'ホール',
  stair_b: '階段', s8: '階段', w1: '階段', w2: '階段', s13: '階段', top: '2階の廊下', toil2_d: '2階の廊下',
  senmen_o: '洗面所', bath_d: '脱衣所', datsui_d: '脱衣所', yo1_d: '洋室1', yo2_d: '洋室2', yo3_d: '洋室3', laundry_d: 'ランドリー', wic_d: 'WIC',
  road: '外', bike: '外', porch_o: '外', porch: '外' };
const areaOf = (n) => AREA[n] || N[n][3].replace(/（.*/, '');
// 場所どうしのつながり。つながる先が1つだけの場所（和室・トイレ・浴室など）は行き止まり＝通り抜けに使わない側
const AREA_ADJ = {};
for (const [a, b] of E) { const x = areaOf(a), y = areaOf(b); if (x !== y) { (AREA_ADJ[x] ||= new Set()).add(y); (AREA_ADJ[y] ||= new Set()).add(x); } }
// X から見て Y の側が「行き止まり」か：X を通らずに Y から外・階段へ行けなければ行き止まり（洗面所から見た脱衣所・浴室など）
function deadSide(x, y) {
  const seen = new Set([x, y]), st = [y];
  while (st.length) { const a = st.pop(); if (a === '外' || a === '階段') return false; for (const b of AREA_ADJ[a] || []) if (!seen.has(b)) { seen.add(b); st.push(b); } }
  return true;
}
const CORRIDOR = new Set(['2階の廊下', 'ホール', '玄関', 'LDK']);   // 通り道になる所：よく使う2つの側で 3路
const tmin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const fmt = (m) => { const h = Math.floor(m / 60), mm = Math.floor(m % 60); return h + ':' + String(mm).padStart(2, '0'); };

// ---- 時間割から、分ごとの位置を計算する ----
function plan(sc) {
  const out = {};
  for (const p of PEOPLE) {
    const rows = SCEN[sc][p.id]; const segs = []; let cur = rows[0][1], free = tmin(rows[0][0]);
    segs.push({ type: 'stay', t0: tmin(SCEN[sc].t0) - 1, t1: tmin(rows[0][0]), node: cur, act: rows[0][2], grp: rows[0][3] });
    for (let i = 0; i < rows.length; i++) {
      const [ts, to, act, grp] = rows[i]; const t = Math.max(tmin(ts), free);
      if (to === 'mom' || cur === 'mom') { segs.push({ type: to === 'mom' ? 'mom' : 'stay', t0: t, t1: 1e9, node: to, act, grp, from: cur }); cur = to; free = t; continue; }
      const r = route(cur, to); let len = 0, stairs = 0;
      for (let k = 1; k < r.length; k++) { const d = dist3(r[k - 1], r[k]); len += d; if (STAIR.has(r[k - 1]) && STAIR.has(r[k])) stairs += d; }
      const sec = (len - stairs) / p.v + stairs / (p.v * 0.5);
      const t1 = t + sec / 60;
      if (r.length > 1) segs.push({ type: 'walk', t0: t, t1, path: r, len, act: '移動中 → ' + N[to][3], grp });
      segs.push({ type: 'stay', t0: t1, t1: 1e9, node: to, act, grp });
      cur = to; free = t1;
    }
    for (let i = 0; i < segs.length - 1; i++) segs[i].t1 = Math.min(segs[i].t1, segs[i + 1].t0);
    out[p.id] = segs;
  }
  return out;
}
const nodeXYZ = (n) => [N[n][0], N[n][1], N[n][2]];
const OFF = { papa: [-20, -14], mama: [20, -14], k1: [-20, 16], k2: [20, 16], baby: [0, 0] };   // 同じ所にいるときに重ならないように（cm）
function posAt(P, id, t, depth = 0) {   // → {x, y(平面 cm), h, seg}
  const segs = P[id]; let s = segs[0];
  for (const g of segs) if (g.t0 <= t) s = g; else break;
  if (s.type === 'mom' && depth < 2) { const m = posAt(P, 'mama', t, depth + 1); return { x: m.x + 14, y: m.y + 4, h: m.h + 1.05, seg: s, carried: true, lying: m.lying }; }
  if (s.type === 'walk') {
    const f = Math.min(1, Math.max(0, (t - s.t0) / Math.max(1e-6, s.t1 - s.t0))) * s.len; let acc = 0;
    for (let k = 1; k < s.path.length; k++) {
      const d = dist3(s.path[k - 1], s.path[k]);
      if (acc + d >= f || k === s.path.length - 1) { const u = d ? Math.min(1, (f - acc) / d) : 1, a = nodeXYZ(s.path[k - 1]), b = nodeXYZ(s.path[k]); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, h: a[2] + (b[2] - a[2]) * u, seg: s, walking: true, on: [s.path[k - 1], s.path[k]] }; }
      acc += d;
    }
  }
  const n = nodeXYZ(s.node), lying = /^bed/.test(s.node), o = lying ? [0, 0] : OFF[id] || [0, 0];
  return { x: n[0] + o[0], y: n[1] + o[1], h: n[2], seg: s, lying };
}

// ---- 数字のまとめ：歩いた距離・階段・混み合い ----
function analyze(sc, P) {
  const S = SCEN[sc], a = tmin(S.t0), b = tmin(S.t1), res = { per: {}, clash: [] };
  for (const p of PEOPLE) {
    let m = 0, up = 0, dn = 0;
    for (const g of P[p.id]) if (g.type === 'walk' && g.t0 < b) {
      m += g.len; const h0 = N[g.path[0]][2], h1 = N[g.path[g.path.length - 1]][2];
      if (h0 < 1.5 && h1 > 1.5) up++; if (h0 > 1.5 && h1 < 1.5) dn++;
    }
    const carried = P[p.id].some((g) => g.type === 'mom');
    res.per[p.id] = { m, up, dn, carried };
  }
  const open = {};
  for (let t = a; t <= b; t += 1 / 6) {
    const at = {}; for (const p of PEOPLE) at[p.id] = posAt(P, p.id, t);
    for (let i = 0; i < PEOPLE.length; i++) for (let j = i + 1; j < PEOPLE.length; j++) {
      const A = at[PEOPLE[i].id], B = at[PEOPLE[j].id]; if (A.carried || B.carried) continue;
      let where = null;
      if (!A.walking && !B.walking && A.seg.node === B.seg.node && SMALL[A.seg.node]) where = SMALL[A.seg.node];
      const dir = (q) => Math.sign(N[q.seg.path[q.seg.path.length - 1]][2] - N[q.seg.path[0]][2]);
      if (A.walking && B.walking && A.on.every((n) => STAIR.has(n)) && B.on.every((n) => STAIR.has(n)) && dir(A) !== dir(B)) where = '階段（すれ違い）';
      const key = PEOPLE[i].id + '|' + PEOPLE[j].id + '|' + where;
      if (where && !(A.seg.grp && A.seg.grp === B.seg.grp)) { if (!open[key]) open[key] = { who: [PEOPLE[i].name, PEOPLE[j].name], where, t0: t, t1: t }; else open[key].t1 = t; }
      else if (open[key]) { res.clash.push(open[key]); delete open[key]; }
    }
  }
  for (const k in open) res.clash.push(open[k]);
  res.clash.sort((x, y) => x.t0 - y.t0);
  return res;
}

// ---- 3D の人形 ----
function label(text, col) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), fs = 34;
  g.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  const w = Math.min(1400, Math.ceil(g.measureText(text).width) + 36); c.width = w; c.height = fs + 22;
  g.font = `bold ${fs}px "Hiragino Sans","Yu Gothic",sans-serif`;
  g.fillStyle = 'rgba(255,255,255,0.93)'; g.fillRect(0, 0, w, c.height);
  g.fillStyle = '#' + col.toString(16).padStart(6, '0'); g.fillRect(0, 0, 12, c.height);
  g.fillStyle = '#222'; g.textBaseline = 'middle'; g.fillText(text, 20, c.height / 2 + 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.renderOrder = 30;
  s.scale.set(0.16 * w / c.height, 0.16, 1); s.userData.base = s.scale.clone(); s.userData.noOcc = true; return s;
}
function figure(p) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: p.col, roughness: 0.6 }), skin = new THREE.MeshStandardMaterial({ color: 0xf0d2b8, roughness: 0.7 });
  const s = p.h / 1.7, r = p.baby ? 0.07 : 0.15 * Math.max(0.6, s);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.05, p.h * 0.62 - 2 * r), 6, 14), m); body.position.y = p.h * 0.36; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(p.baby ? 0.07 : 0.1 * Math.max(0.75, s), 16, 12), skin); head.position.y = p.h * 0.86; g.add(head);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), m); nose.position.set(0, p.h * 0.86, (p.baby ? 0.07 : 0.1 * Math.max(0.75, s))); g.add(nose);   // 向きが分かるように
  g.traverse((o) => { o.castShadow = true; o.userData.noAO = true; });
  // 足元の色の丸（上から見たときに見つけやすく）
  const disc = new THREE.Mesh(new THREE.CircleGeometry(p.baby ? 0.12 : 0.32, 28), new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.8, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03; disc.userData.noAO = true; g.add(disc); g.userData.disc = disc;
  return g;
}

// ---- 画面（下の板）----
const css = `
#simbox{position:fixed;left:8px;top:8px;z-index:60;width:min(360px,94vw);max-height:40vh;overflow:auto;-webkit-overflow-scrolling:touch;overflow-wrap:anywhere;background:rgba(28,30,33,.92);color:#fff;border-radius:14px;padding:6px 10px 8px;box-shadow:0 6px 20px rgba(0,0,0,.4);font-size:14px;line-height:1.45;display:none}
#simbox.min{width:auto;max-height:none;overflow:visible}
#simbox.min .simbody,#simbox.min .simttl{display:none}
#simbox .simhead{display:flex;align-items:center;gap:4px}
#simbox .simhead button{min-width:44px;min-height:40px;font-size:15px}
#simbox #simx{background:#e86a33;border-color:#e86a33;color:#fff;font-weight:700;white-space:nowrap;padding:0 10px}
#simbox button,#simbox select,#simbox summary{touch-action:manipulation;-webkit-tap-highlight-color:rgba(255,255,255,.2)}
#simbox button,#simbox select{font:inherit;font-size:13px;border-radius:8px;border:1px solid #555;background:#2c3035;color:#fff;padding:5px 9px;margin:2px 2px}
#simbox summary{cursor:pointer;padding:4px 0}
#simbox button.on{background:#d85a10;border-color:#d85a10}
#simbox .clock{font-size:22px;font-weight:700;letter-spacing:1px;white-space:nowrap;flex:none;min-width:3.2em}
#simbox .who{display:flex;gap:6px;align-items:flex-start;padding:1px 0;cursor:pointer;font-size:13px}#simbox .who .sub{display:inline;margin-left:6px}#simbox .who > div{display:block}
#simbox .who.sel{background:rgba(255,255,255,.08);border-radius:6px}
#simbox .dot{width:12px;height:12px;border-radius:50%;margin-top:4px;flex:none}
#simbox .sub{color:#b8bcc0;font-size:12px}
#simbox table{border-collapse:collapse;width:100%;font-size:12.5px}#simbox td,#simbox th{border-bottom:1px solid #444;padding:3px 4px;text-align:left}
#simbox input[type=range]{width:100%}
#simbox select{max-width:100%}
#simind{position:fixed;left:0;top:0;width:100%;height:100%;z-index:55;pointer-events:none;display:none}
#simind .ind{position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;touch-action:manipulation;display:flex;align-items:center;gap:4px;white-space:nowrap;background:rgba(255,255,255,.9);color:#222;border-radius:10px;padding:2px 8px 2px 3px;font:600 12px/1.35 "Hiragino Sans","Yu Gothic",sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35);border-left:5px solid}
#simind .ind .tg{font-weight:400;color:#555;font-size:11px}
#simind .ind .ar{width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid;flex:none}
#simind .ind.pin{opacity:.85}
#simind .fltag{position:absolute;left:0;top:0;background:rgba(232,106,51,.92);color:#fff;border-radius:8px;padding:1px 9px;font:700 14px/1.5 "Hiragino Sans","Yu Gothic",sans-serif;pointer-events:none;display:none}
`;
let state = null;
function el(html) { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; }

function build() {
  const d = window._dbg; if (!d || !d.furn) return null;
  document.head.append(el(`<style>${css}</style>`));
  // 上の1行（時計・再生・たたむ・閉じる）はたたんでも残す。たたむと、この1行だけの小さな板になる
  const box = el(`<div id="simbox"><div class="simhead"><b class="simttl" style="font-size:13px">暮らしの動き</b><span class="clock" id="simclk">6:00</span>
    <button id="simplay" aria-label="再生">▶</button><span style="flex:1"></span><button id="simmin">たたむ</button><button id="simx" title="暮らしの動きを終えて、自分で動かす見方に戻る">✕ 終わる</button></div>
  <div class="simbody">
    <div><select id="simsc" aria-label="シーン">${SCENES.map((x) => `<option value="${x.id}">${x.name}</option>`).join('')}</select><select id="simspd"><option value="10">10倍</option><option value="30">30倍</option><option value="60" selected>60倍</option><option value="120">120倍</option></select>
      <select id="simssn" aria-label="季節"><option value="12-22">冬至（12/22）</option><option value="3-20">春分（3/20）</option><option value="6-21">夏至（6/21）</option><option value="9-23">秋分（9/23）</option><option value="today">今日</option></select></div>
    <div class="sub" id="simlook" style="display:none"></div>
    <div class="sub" id="simq" style="display:none;color:#ffcf9a"></div>
    <input type="range" id="simt" min="0" max="100" step="0.1" value="0">
    <div class="sub" style="display:flex;gap:6px;align-items:center"><label style="flex:none"><input type="checkbox" id="simsunon" checked> 日差し・暗さも合わせる</label><span id="simsun"></span></div>
    <div><button data-view="auto" class="on">自動</button><button data-view="1">上から1階</button><button data-view="2">上から2階</button><button data-view="both">上から1・2階</button><button data-view="in">中から</button><button data-view="eye">目線で歩く</button>
      <label class="sub"><input type="checkbox" id="simtrail" checked> 歩いた道</label> <label class="sub"><input type="checkbox" id="simdark"> 暗い中の道（黄）</label></div>
    <div><select id="simlt" aria-label="照明の点け方"><option value="all">照明：全部点ける</option><option value="people">照明：人のいる所だけ</option></select><button id="simltb">照明の一覧</button></div>
    <details id="simppl" open><summary><b>家族</b> <span class="sub">名前をタップ＝その人を追いかける</span></summary><div id="simwho"></div></details>
    <details id="simdk"><summary><b>暗い中で歩く所（照明・スイッチ・外灯）</b></summary><div id="simdkb"></div></details>
    <details id="simres"><summary><b>結果（歩いた距離・混み合い）</b></summary><div id="simresb"></div><div class="sub" id="simguess" style="margin-top:6px"></div></details>
  </div></div>`);
  document.body.append(box);
  // 見えない人の名札（ほかの階・画面の外・後ろ）。家の絵の上か画面の端に小さく出す
  const ind = el('<div id="simind"></div>'); document.body.append(ind);
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) ind.addEventListener(ev, (e) => { if (e.target !== ind) e.stopPropagation(); });
  const root = new THREE.Group(); root.name = 'sim'; d.furn.add(root);
  const FL1 = 0.59;
  const figs = {}, labels = {};
  for (const p of PEOPLE) { const f = figure(p); root.add(f); figs[p.id] = f; }
  const trails = new THREE.Group(); root.add(trails);
  const darkG = new THREE.Group(); darkG.visible = false; root.add(darkG);
  state = { d, box, ind, chips: {}, sunOn: true, sunPrev: null, root, figs, labels, trails, darkG, rng: null, scene: SCENES[0], sc: 'am', t: 0, play: false, view: 'auto', sel: 'mama', last: 0, FL1, P: null, res: null };
  const $ = (q) => box.querySelector(q);
  // 板の上の操作が、下の 3D（指で回す・タップで色選び）に伝わらないようにする
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation());
  tap($('#simx'), () => close());
  tap($('#simmin'), () => fold(!box.classList.contains('min')));
  $('#simsc').onchange = () => loadScene($('#simsc').value);
  $('#simlt').onchange = () => { window._light && window._light.setMode($('#simlt').value); };
  tap($('#simltb'), () => { window._light && window._light.open(); });
  $('#simdark').onchange = () => { state.darkG.visible = $('#simdark').checked; inval(); };
  tap($('#simplay'), () => { state.play = !state.play; if (!state.play) sunSync(true); if (state.play && state.t >= rng()[1] - 0.01) state.t = rng()[0]; setPlayBtn(); state.last = performance.now(); loop(); });
  tap($('#simwho'), (e) => { const x = e.target.closest && e.target.closest('.who'); if (!x) return; state.sel = x.dataset.id; state.eyeInit = false; applyView(true); update(); });
  $('#simt').oninput = () => { const [a, b] = rng(); state.t = a + (b - a) * $('#simt').value / 100; update(); };
  $('#simtrail').onchange = () => { trails.visible = $('#simtrail').checked; inval(); };
  $('#simssn').onchange = () => { if (d.sunState) { d.sunState.season = $('#simssn').value; d.applySun && d.applySun(); } sunSync(true); darkStudy(); };
  $('#simsunon').onchange = () => { state.sunOn = $('#simsunon').checked; if (state.sunOn) sunSync(true); else sunRestore(); };
  for (const b of box.querySelectorAll('[data-view]')) tap(b, () => { state.view = b.dataset.view; state.eyeInit = false; for (const x of box.querySelectorAll('[data-view]')) x.classList.toggle('on', x === b); applyView(true); update(); });
  tap(ind, (e) => { const x = e.target.closest && e.target.closest('.ind'); if (!x) return; state.sel = x.dataset.id; state.eyeInit = false;
    if (state.view === '1' || state.view === '2') { state.view = 'auto'; for (const b of box.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === 'auto'); }   // 階を決めて見ているときは「自動」に戻し、その人の階へ
    applyView(true); update(); });   // 札をタップ＝その人を追いかける
  return state;
}
// タップ：指を離した時点で動かす（iPad では、時計が毎コマ書き換わっていると click が届かないことがあるため）。
// 板をスクロールしただけのときは pointercancel になり、動かない。キーボード操作の click も受ける
function tap(elm, fn) {
  let id = null, x0 = 0, y0 = 0, done = 0;
  elm.addEventListener('pointerdown', (e) => { id = e.pointerId; x0 = e.clientX; y0 = e.clientY; });
  elm.addEventListener('pointercancel', () => { id = null; });
  elm.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return; id = null;
    if (Math.hypot(e.clientX - x0, e.clientY - y0) > 12) return;
    done = performance.now(); fn(e);
  });
  elm.addEventListener('click', (e) => { if (performance.now() - done < 700) return; fn(e); });   // 指で押したときは pointerup で済んでいる
}
function setPlayBtn() { const b = state.box.querySelector('#simplay'); b.textContent = state.play ? '⏸' : '▶'; b.setAttribute('aria-label', state.play ? '止める' : '再生'); b.classList.toggle('on', state.play); }
function fold(min) { const b = state.box; b.classList.toggle('min', min); b.querySelector('#simmin').textContent = min ? 'ひらく' : 'たたむ'; }
function inval() { const d = state.d; d.ext && d.ext.invalidate && d.ext.invalidate(); }
function load(sc) {
  state.sc = sc; const S = SCEN[sc]; state.P = plan(sc); state.res = analyze(sc, state.P); state.t = tmin(S.t0);
  // 歩いた道（人ごとの色の線）
  const tr = state.trails; while (tr.children.length) { const o = tr.children[0]; tr.remove(o); o.geometry.dispose(); o.material.dispose(); }
  for (const p of PEOPLE) {
    if (p.baby) continue;
    const pts = [];
    for (const g of state.P[p.id]) if (g.type === 'walk') for (const n of g.path) { const q = N[n]; pts.push(new THREE.Vector3(PX(q[0]) + (PEOPLE.indexOf(p) - 2) * 0.03, state.FL1 + q[2] + 0.04, PZ(q[1]))); }
    if (pts.length < 2) continue;
    tr.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: p.col, transparent: true, opacity: 0.75, depthTest: false })));
  }
  // 結果の表
  const r = state.res;
  let h = '<table><tr><th>人</th><th>歩いた距離</th><th>階段（上り／下り）</th></tr>';
  for (const p of PEOPLE) { const x = r.per[p.id]; h += `<tr><td><span style="color:#${p.col.toString(16).padStart(6, '0')}">●</span> ${p.name}</td><td>${x.carried && p.baby ? '（抱っこ）' : '約 ' + Math.round(x.m) + ' m'}</td><td>${x.up}回／${x.dn}回</td></tr>`; }
  h += '</table><div style="margin-top:6px"><b>同じ時間に同じ狭い場所にいる所</b>（いっしょに動く組は除く）</div>';
  h += r.clash.length ? '<ul style="margin:4px 0;padding-left:18px">' + r.clash.map((c) => `<li data-t0="${c.t0}" data-t1="${c.t1}">${fmt(c.t0)}〜${fmt(c.t1 + 1 / 6)}　${c.where}：${c.who.join('と')}</li>`).join('') + '</ul>' : '<div class="sub">なし</div>';
  state.box.querySelector('#simresb').innerHTML = h;
  state.box.querySelector('#simguess').innerHTML = '【推測】で入れた所：' + S.guess.join('／') + '。直したい所は教えてください。';
  darkStudy();
  update(); applyView(true);
}
function rng() { const S = SCEN[state.sc]; return state.rng || [tmin(S.t0), tmin(S.t1)]; }
const isIn = () => state.view === 'in' || state.view === 'eye';
function loadScene(id) {
  const x = SCENES.find((y) => y.id === id) || SCENES[0]; state.scene = x;
  if (state.sc !== x.sc || !state.P) load(x.sc);
  state.rng = x.all ? null : [tmin(x.t0), tmin(x.t1)]; state.t = rng()[0];
  if (x.who) state.sel = x.who;
  const lk = state.box.querySelector('#simlook'); lk.style.display = x.look ? '' : 'none'; lk.textContent = x.look ? '見るポイント：' + x.look : '';
  state.box.querySelector('#simsc').value = x.id; state.eyeInit = false;
  // 結果の「混み合い」のうち、このシーンの時間に入るものに印をつける
  for (const li of state.box.querySelectorAll('#simresb li[data-t0]')) { const on = !!state.rng && +li.dataset.t1 >= state.rng[0] && +li.dataset.t0 <= state.rng[1]; li.style.fontWeight = on ? '700' : ''; li.style.color = on ? '#ffb27a' : ''; }
  update(); applyView(true);
}
function update() {
  const S = SCEN[state.sc], t = state.t, P = state.P;
  const box = state.box;
  applyView(false);   // 先に見る階を決めてから、人の表示を決める
  box.querySelector('#simclk').textContent = fmt(t);
  sunSync(false);
  { const [a, b] = rng(); box.querySelector('#simt').value = (t - a) / (b - a) * 100; }
  let wh = '';
  const babyHeld = posAt(P, 'baby', t).carried;   // 抱っこ中は母の名札を「母・赤ちゃん」にする
  for (const p of PEOPLE) {
    const q = posAt(P, p.id, t), f = state.figs[p.id];
    f.position.set(PX(q.x), state.FL1 + q.h, PZ(q.y));
    // 向き：歩いている方向
    if (q.walking) { const nx = posAt(P, p.id, t + 0.05); const dx = PX(nx.x) - PX(q.x), dz = PZ(nx.y) - PZ(q.y); if (Math.hypot(dx, dz) > 1e-4) f.rotation.y = Math.atan2(dx, dz); }
    f.rotation.x = 0; f.rotation.z = q.lying && !p.baby ? Math.PI / 2 : 0;
    if (q.lying && !p.baby) { f.position.y += 0.15; f.rotation.y = Math.PI; if (q.seg.node === 'bed1') f.position.z += p.id === 'k1' ? -0.22 : 0.22; }   // 息子と娘は同じベッドに並んで寝る   // 寝ている人は頭が東（まくらの側）
    const act = q.seg.act, top = !isIn(), nm = p.name.replace(/（.*/, '') + (p.id === 'mama' && babyHeld ? '・赤ちゃん' : ''), txt = top ? nm : nm + '：' + act;
    if (state.labels[p.id] !== txt) {
      if (f.userData.lab) { const o = f.userData.lab; f.remove(o); o.material.map.dispose(); o.material.dispose(); }   // 古い名札の絵は捨てる（中から見ると文字がよく変わるので、残すと重くなる）
      const L = label(txt, p.col); f.add(L); f.userData.lab = L; state.labels[p.id] = txt;
    }
    if (f.userData.lab) f.userData.lab.visible = !q.carried;   // 全員に名札（抱っこ中の赤ちゃんは母の名札にまとめる）
    f.userData.disc.visible = !q.carried && !q.lying;
    f.visible = isIn() || state.floor === 'both' || (q.h > 1.6 ? 2 : 1) === state.floor;   // 上から見るときは、見ている階の人だけ（1・2階を並べるときは全員）
    if (state.view === 'eye' && (p.id === state.sel || (state.sel === 'mama' && p.id === 'baby' && q.carried))) f.visible = false;   // 目線で歩くときは、自分（と抱っこしている赤ちゃん）は見せない
    if (f.userData.lab) {   // 上から見るときは大きめ。選んだ人はさらに大きく。重ならないよう人ごとに高さをずらす
      const L = f.userData.lab, k = isIn() ? 1 : (p.id === state.sel ? 2.0 : 1.6) * (state.floor === 'both' ? 1.3 : 1), rel = (q.h > 1.6 ? q.h - FL2 : q.h) + (q.lying && !p.baby ? 0.15 : 0),   // 床からの高さ（ベッドの上なら約0.6）
        yy = isIn() ? p.h + 0.25 : 1.0 + PEOPLE.indexOf(p) * 0.17 - rel;   // 上から見るときは床から 1.0〜1.7m（2.1m で切っているのでその下）
      L.scale.copy(L.userData.base).multiplyScalar(k);
      if (q.lying && !p.baby) L.position.set(yy, 0, 0); else L.position.set(0, yy, 0);   // 寝ている人は体が横向きなので、体の x が上
    }
    const where = N[q.walking ? q.on[1] : (q.seg.node === 'mom' ? 'kitchen' : q.seg.node)];
    wh += `<div class="who${state.sel === p.id ? ' sel' : ''}" data-id="${p.id}"><span class="dot" style="background:#${p.col.toString(16).padStart(6, '0')}"></span><div><b>${p.name}</b>　${q.carried ? 'ママに抱っこ' : act}<div class="sub">${q.carried ? '' : (q.walking ? '移動中' : where[3])}</div></div></div>`;
  }
  // 照明：人のいる場所（寝ている人・抱っこの赤ちゃんは数えない）を照明の板に伝える
  if (window._light) {
    const occ = new Set();
    for (const p of PEOPLE) { const q = posAt(P, p.id, t); if (q.carried || q.lying) continue; if (q.walking) { occ.add(areaOf(q.on[0])); occ.add(areaOf(q.on[1])); } else occ.add(areaOf(q.seg.node)); }
    window._light.setOcc(occ);
  }
  const w = box.querySelector('#simwho'); if (w.dataset.h !== wh) { w.innerHTML = wh; w.dataset.h = wh; }   // 変わったときだけ書き換える（指の下の名前が消えないように）
  // 目線で歩くときは、色の線（歩いた道）は視界のじゃまになるので消す。暗い中の道（黄）は壁の向こうを透かさない
  state.trails.visible = state.box.querySelector('#simtrail').checked && state.view !== 'eye';
  if (state.darkG.userData.m) state.darkG.userData.m.depthTest = isIn();
  for (const m of state.darkG.children) m.visible = isIn() || state.floor === 'both' || m.userData.fl === state.floor;
  eyeCam();
  inval();
}
// ---- 目線で歩く ----
// 選んだ人の目の高さにカメラを置き、歩いている間は進む方向へ少しずつ向く。止まっている間は指で見回せる
const EYE = { papa: 1.6, mama: 1.48, k1: 0.95, k2: 0.78 };
function eyeCam() {
  if (state.view !== 'eye') return;
  const d = state.d, id = state.sel, p = PEOPLE.find((x) => x.id === id), q = posAt(state.P, id, state.t);
  const up = q.carried ? 0.3 : q.lying ? 0.3 : (EYE[id] || p.h * 0.92);
  const pos = d.furn.localToWorld(new THREE.Vector3(PX(q.x), state.FL1 + q.h + up + (q.lying ? 0.15 : 0), PZ(q.y)));
  d.camera.position.copy(pos);
  let tgtYaw = null, tgtPitch = q.lying ? 0.9 : -0.12;
  if (q.walking) {
    const nx = posAt(state.P, id, state.t + 0.06), dir = new THREE.Vector3(PX(nx.x) - PX(q.x), 0, PZ(nx.y) - PZ(q.y));
    if (dir.lengthSq() > 1e-6) { dir.transformDirection(d.furn.matrixWorld); dir.y = 0; tgtYaw = d.heading(dir.normalize()); }
    const dh = nx.h - q.h; if (Math.abs(dh) > 0.01) tgtPitch = dh > 0 ? 0.05 : -0.35;   // 階段：上りは前、下りは足元
  }
  const ins = d.inside, k = state.eyeInit && state.play ? 0.12 : 1;   // 再生中は少しずつ向く。止めてつまみを動かしたときはすぐ向く
  if (tgtYaw !== null) { let a = tgtYaw - ins.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); ins.yaw += a * k; }
  if (q.walking || q.lying || !state.eyeInit) ins.pitch += (tgtPitch - ins.pitch) * k;
  state.eyeInit = true;
  const vp = document.getElementById('vpname'), txt = p.name.replace(/（.*/, '') + 'の目線（目の高さ 約' + Math.round((q.lying || q.carried ? up : EYE[id] || p.h * 0.92) * 100) + 'cm）' + (q.walking ? '・歩いている間は実際の速さ' : '');
  if (vp && vp.textContent !== txt) { vp.textContent = txt; state.eyeVp = true; }
}
// 見る方向：上から見るときは、その階の天井より上を切って見せる
let lastFloor = null;
function applyView(force) {
  const d = state.d, view = state.view;
  const q = posAt(state.P, state.sel, state.t), floor = view === '1' ? 1 : view === '2' ? 2 : (q.h > 1.6 ? 2 : 1);
  if (view === 'eye') {
    d.renderer.clippingPlanes = [];
    if (force) {
      if (!d.inside.on) d.enterInside(); lastFloor = null;
      // 動画のように見られるよう、下の操作と左上の板はたたむ（目線をやめたら元に戻す）
      const bar = document.getElementById('bar'), bm = document.getElementById('barmin');
      if (bar && bm && !bar.classList.contains('min')) { bm.click(); state.eyeBar = true; }
      if (!state.box.classList.contains('min')) { fold(true); state.eyeFold = true; }
    }
    return;
  }
  eyeOff();
  if (view === 'in') {
    d.renderer.clippingPlanes = [];
    if (force) { if (!d.inside.on) d.enterInside(); lastFloor = null; const w = state.figs[state.sel].getWorldPosition(new THREE.Vector3()); d.camera.position.set(w.x - 1.0, w.y + 1.55, w.z + 1.0); d.inside.yaw = d.heading(new THREE.Vector3(1, 0, -1)); d.inside.pitch = -0.3; }
    return;
  }
  if (view === 'both') {
    d.renderer.clippingPlanes = [];
    if (!force && lastFloor === 'both') return;
    lastFloor = 'both'; state.floor = 'both'; state.splitKey = '';
    if (d.inside.on) { d.exitInside(); const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none'; }
    inval(); return;   // カメラは splitRender が画面の分け方に合わせて置く
  }
  if (!force && floor === lastFloor) return;
  lastFloor = floor; state.floor = floor;
  if (d.inside.on) { d.exitInside(); const ui = document.getElementById('ui'); if (ui) ui.style.display = 'none'; }   // 中から戻ったときも説明の板は隠したまま
  const base = state.FL1 + (floor === 2 ? FL2 : 0);
  const c = d.furn.localToWorld(new THREE.Vector3(PX(477.75), base, PZ(409.5)));
  const cut = d.furn.localToWorld(new THREE.Vector3(0, base + 2.1, 0)).y;
  d.renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), cut)];
  if (d.orbit) {   // 縦長の画面（スマホ）は少し引いて、上の操作板に隠れないよう家を下に寄せる
    // 横長の画面（iPad 横・パソコン）は、左上の板をよけて家を右へ寄せる
    const asp = innerWidth / innerHeight, k = Math.max(1, 1.3 / asp), sh = asp < 1 ? 6 : 0, sx = asp >= 1 ? 2.2 : 0;
    d.camera.position.set(c.x - sx, c.y + 10 * k, c.z + 5 * k - sh); d.orbit.target.set(c.x - sx, c.y, c.z - sh); d.orbit.update();
  }
  inval();
}
// ---- 上から1・2階を並べる ----
// 左上の板をよけた残りの画面を2つに分け、1階と2階をそれぞれ上から描く（1つのカメラを階の高さ分だけずらして、指の操作は両方に効く）。
// 1階の絵は 1階の床から 2.1m より上を切る。2階の絵は 2階の床から 2.1m より上と、2階の床より下（1階・外）を切る
const FOOT = [10.6, 9.2];   // 家の大きさ＋余白（m、東西・南北）
let splitLayT = 0, splitBox = null;
function splitLayout() {
  const W = innerWidth, H = innerHeight, now = performance.now();
  if (!splitBox || now - splitLayT > 300) { splitBox = state.box.getBoundingClientRect(); splitLayT = now; }
  const b = splitBox;
  let ax = 0, ay = 0, aw = W, ah = H;
  // 板の下か右の、広く空いている方を使う
  const below = (H - b.bottom - 6) * W, right = (W - b.right - 6) * H;
  if (below >= right && b.bottom < H * 0.75) { ay = b.bottom + 6; ah = H - ay; } else if (b.right < W * 0.75) { ax = b.right + 6; aw = W - ax; }
  const fit = (cw, ch) => Math.min(cw / FOOT[0], ch / FOOT[1]);
  const side = fit(aw / 2, ah) >= fit(aw, ah / 2);   // 横に並べる方が大きく描けるなら横、そうでなければ縦
  const g = 4;
  const v = side ? [{ fl: 1, x: ax, y: ay, w: aw / 2 - g / 2, h: ah }, { fl: 2, x: ax + aw / 2 + g / 2, y: ay, w: aw / 2 - g / 2, h: ah }]
                 : [{ fl: 2, x: ax, y: ay, w: aw, h: ah / 2 - g / 2 }, { fl: 1, x: ax, y: ay + ah / 2 + g / 2, w: aw, h: ah / 2 - g / 2 }];   // 縦なら2階が上
  for (const o of v) { o.x = Math.round(o.x); o.y = Math.round(o.y); o.w = Math.max(1, Math.round(o.w)); o.h = Math.max(1, Math.round(o.h)); }
  return v;
}
// 画面の分け方が変わったら（板をたたむ・画面を回す）、1階の真ん中を見るようにカメラを置き直す
function splitFrame(cell) {
  const d = state.d, cam = d.camera;
  const c = d.furn.localToWorld(new THREE.Vector3(PX(477.75), state.FL1, PZ(409.5)));
  const vf = cam.fov * Math.PI / 180, asp = cell.w / cell.h, hf = 2 * Math.atan(Math.tan(vf / 2) * asp);
  const dist = Math.max(FOOT[0] / 2 / Math.tan(hf / 2), FOOT[1] * 0.92 / 2 / Math.tan(vf / 2)) + 2.2;   // 斜めに見るぶん奥行きは少し縮む
  const dir = new THREE.Vector3(0, 10, 4).normalize();
  cam.position.copy(c).addScaledVector(dir, dist);
  if (d.orbit) { d.orbit.target.copy(c); d.orbit.update(); } else cam.lookAt(c);
}
const _o1 = new THREE.Vector3(), _o2 = new THREE.Vector3(), _sz = new THREE.Vector2();
function splitRender() {
  if (!state || state.view !== 'both' || state.box.style.display === 'none' || state.d.inside.on) { if (state && state.tags) for (const t of state.tags) t.style.display = 'none'; return false; }
  const d = state.d, r = d.renderer, cam = d.camera, H = innerHeight;
  const cells = splitLayout(), key = cells.map((o) => [o.x, o.y, o.w, o.h].join(',')).join('|');
  if (state.splitKey !== key) {
    state.splitKey = key; splitFrame(cells[0]);
    // 「1階」「2階」の札
    if (!state.tags) state.tags = [1, 2].map((n) => { const t = el(`<div class="fltag">${n}階</div>`); state.ind.append(t); return t; });
    for (const o of cells) { const t = state.tags[o.fl - 1]; t.style.display = 'block'; t.style.transform = `translate(${o.x + 8}px,${o.y + 6}px)`; }
  }
  d.furn.updateMatrixWorld();
  const off = d.furn.localToWorld(_o1.set(0, FL2, 0)).sub(d.furn.localToWorld(_o2.set(0, 0, 0)));   // 1階→2階のずれ（世界座標）
  const y = (h) => d.furn.localToWorld(_o2.set(0, h, 0)).y;
  const b1 = state.FL1, b2 = state.FL1 + FL2;
  const planes = { 1: [new THREE.Plane(new THREE.Vector3(0, -1, 0), y(b1 + 2.1))], 2: [new THREE.Plane(new THREE.Vector3(0, -1, 0), y(b2 + 2.1)), new THREE.Plane(new THREE.Vector3(0, 1, 0), -y(b2 - 0.3))] };
  r.getSize(_sz);
  const asp0 = cam.aspect, au = r.shadowMap.autoUpdate;
  r.setScissorTest(true);
  r.setViewport(0, 0, _sz.x, _sz.y); r.setScissor(0, 0, _sz.x, _sz.y); r.clear();
  cells.forEach((o, i) => {
    r.setViewport(o.x, H - o.y - o.h, o.w, o.h); r.setScissor(o.x, H - o.y - o.h, o.w, o.h);
    cam.aspect = o.w / o.h; cam.updateProjectionMatrix();
    if (o.fl === 2) cam.position.add(off);
    cam.updateMatrixWorld();
    r.clippingPlanes = planes[o.fl];
    if (i > 0) r.shadowMap.autoUpdate = false;   // 影は1回目に作ったものを使う
    r.render(d.scene, cam);
    r.shadowMap.autoUpdate = au;
    if (o.fl === 2) { cam.position.sub(off); cam.updateMatrixWorld(); }
  });
  r.setScissorTest(false); r.setViewport(0, 0, _sz.x, _sz.y);
  cam.aspect = asp0; cam.updateProjectionMatrix();
  r.clippingPlanes = [];
  return true;
}
// ---- 日差しと暗さ ----
// 暮らしの動きの時刻に合わせて、太陽の位置（季節はこの板か、日差しの板で選んだもの）を動かす。
// 太陽が地平線より下（日の出前・日没後）は「夜にする（照明をつける）」と同じ状態にする。閉じたら元の時刻・夜の設定に戻す
// 目線で歩くのをやめたとき：自動でたたんだ板を戻し、上の見出しを元の立ち位置の名前に戻す
function eyeOff() {
  const d = state.d;
  if (state.eyeBar) { state.eyeBar = false; const bar = document.getElementById('bar'), bm = document.getElementById('barmin'); if (bar && bm && bar.classList.contains('min')) bm.click(); }
  if (state.eyeFold) { state.eyeFold = false; fold(false); }
  if (state.eyeVp) { state.eyeVp = false; if (d.inside.on && d.goVP) { const p = d.camera.position.clone(), y = d.inside.yaw, pi = d.inside.pitch; d.goVP(d.inside.vp); d.camera.position.copy(p); d.inside.yaw = y; d.inside.pitch = pi; } }
}
function sunSync(force) {
  const d = state.d; if (!state.sunOn || !d.sunState || !d.setHour || !d.ext) return;
  const el = state.box.querySelector('#simsun'), ssn = state.box.querySelector('#simssn');
  if (!state.sunPrev) state.sunPrev = { hour: d.sunState.hour, night: d.ext.isNight() };
  if (ssn.value !== d.sunState.season) { ssn.value = d.sunState.season; darkStudy(); }   // 日差しの板で季節を変えたときも合わせる
  const h = state.t / 60;
  if (!force && Math.abs(h - d.sunState.hour) < 1 / 120 && state.sunTxt) return;
  d.setHour(h);
  const dark = d.sunState.alt <= 0.01;
  if (dark !== d.ext.isNight()) { d.ext.setNight(dark); const n = document.getElementById('night'); if (n) n.checked = dark; }
  const deg = Math.round(d.sunState.alt * 180 / Math.PI), nm = ssn.selectedOptions[0].textContent.replace(/（.*/, '');
  const txt = nm + '　' + (dark ? (h < 12 ? '日の出前' : '日没後') + '（照明をつけています）' : '太陽の高さ ' + deg + '°');
  if (state.sunTxt !== txt) { el.textContent = txt; state.sunTxt = txt; }
}
function sunRestore() {
  const d = state.d, p = state.sunPrev; state.sunPrev = null; state.sunTxt = null; state.box.querySelector('#simsun').textContent = '';
  if (!p || !d.setHour) return;
  d.setHour(p.hour);
  if (d.ext.isNight() !== p.night) { d.ext.setNight(p.night); const n = document.getElementById('night'); if (n) n.checked = p.night; }
  inval();
}
// ---- 暗い中で歩く所 ----
// 朝・夜の両方の時間割で、太陽が地平線より下の時刻に歩く道を集める（季節は板で選んだもの）。
// 場所ごとに「どちら側から入って、どちら側へ出るか」を数え、2つ以上の側から出入りする所は 3路スイッチ（両側で点け消し）の候補にする
function seasonMD() { const s = state.d.sunState ? state.d.sunState.season : '3-20'; if (s === 'today') { const t = new Date(); return [t.getMonth() + 1, t.getDate()]; } return s.split('-').map(Number); }
function isDark(tm) { const d = state.d; if (!d.sunDir) return false; const [m, dd] = seasonMD(); return d.sunDir(m, dd, tm / 60, new THREE.Vector3()).y <= 0.01; }
const SMALL_LIGHT = new Set(['1階トイレ', '2階トイレ', 'WIC', 'シューズクローク', '玄関', 'ランドリー', '脱衣所']);
function darkStudy() {
  if (!state.P) return;
  const A = {}, sname = ({ '12-22': '冬至', '3-20': '春分', '6-21': '夏至', '9-23': '秋分', today: '今日' })[state.d.sunState ? state.d.sunState.season : '3-20'];
  const add = (ar) => (A[ar] ||= { n: 0, sides: {}, who: new Set(), times: [], stay: 0 });
  const lines = [];
  for (const sc of ['am', 'pm']) {
    const P = sc === state.sc ? state.P : plan(sc);
    for (const p of PEOPLE) {
      if (p.baby) continue;
      const segs = P[p.id];
      for (let i = 0; i < segs.length; i++) {
        const g = segs[i]; if (g.type !== 'walk' || !isDark(g.t0)) continue;
        if (sc === state.sc) lines.push(g.path);
        const seq = []; for (const n of g.path) { const a = areaOf(n); if (!seq.length || seq[seq.length - 1] !== a) seq.push(a); }
        seq.forEach((a, k) => {
          const o = add(a); o.n++; o.who.add(p.name.replace(/（.*/, '')); o.times.push(g.t0);
          if (k > 0) o.sides[seq[k - 1]] = (o.sides[seq[k - 1]] || 0) + 1;
          if (k < seq.length - 1) o.sides[seq[k + 1]] = (o.sides[seq[k + 1]] || 0) + 1;
        });
        const nx = segs[i + 1]; if (nx && nx.type === 'stay') { const dur = Math.min(nx.t1, tmin(SCEN[sc].t1)) - nx.t0; if (dur < 10 && dur > 0) add(seq[seq.length - 1]).stay++; }   // 暗い中、10分未満だけいる所
      }
    }
  }
  // 3D：暗い中で歩く道（いま見ている朝か夜の分）を黄色の管で
  const G = state.darkG; while (G.children.length) { const c = G.children[0]; G.remove(c); c.geometry.dispose(); }
  const mat = G.userData.m || (G.userData.m = new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.85, depthTest: false }));
  for (const path of lines) {
    // 階ごとに分ける（上から見るときは、見ている階の分だけ出す）
    const parts = []; let cur = null;
    for (let k = 1; k < path.length; k++) {
      const a = path[k - 1], b = path[k], fl = (N[a][2] + N[b][2]) / 2 > 1.6 ? 2 : 1;
      if (!cur || cur.fl !== fl) { cur = { fl, nodes: [a] }; parts.push(cur); }
      cur.nodes.push(b);
    }
    for (const pt of parts) {
      const pts = pt.nodes.map((n) => new THREE.Vector3(PX(N[n][0]), state.FL1 + N[n][2] + 0.06, PZ(N[n][1])));
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.05), pts.length * 6, 0.035, 6, false), mat);
      m.renderOrder = 25; m.userData.noOcc = true; m.userData.fl = pt.fl; G.add(m);
    }
  }
  // 表
  const rows = Object.entries(A).sort((a, b) => b[1].n - a[1].n);
  let h = `<div class="sub">${sname}の日の出前・日没後に歩く所（朝と夜の両方）。【計算】回数は、その場所を通った・出入りした回数。出入りする側の（ ）は、その側から入った・その側へ出た回数</div>`;
  if (!rows.length) h += '<div class="sub">この季節は、暗い中で歩く所はありません</div>';
  else {
    h += '<table><tr><th>場所</th><th>回数</th><th>出入りする側</th><th>候補【推測】</th></tr>';
    for (const [a, o] of rows) {
      const sides = Object.keys(o.sides).sort((x, y) => o.sides[y] - o.sides[x]);
      const thru = CORRIDOR.has(a) && a !== 'LDK' ? sides.filter((x) => x === '外' || (AREA_ADJ[x] ? AREA_ADJ[x].size : 0) > 1) : sides.filter((x) => !deadSide(a, x));   // 通り道は、1部屋だけの行き止まり（トイレ・書斎など）の側を除く。部屋は、行き止まりにつながる側を除く
      let c;
      if (a === '外') c = '外灯・足元灯（人感センサー）';
      else if (a === '階段') c = '3路（1階と2階の両方で点け消し）';
      else {
        c = thru.length >= 2 ? '3路（' + thru.slice(0, 2).join('側と') + '側）' : '入口に1つ' + (thru.length ? '（' + thru[0] + '側）' : '');
        if (thru.length >= 3) c += '。ほかに' + thru.slice(2).join('・') + '側からも入る';
      }
      if (o.stay && SMALL_LIGHT.has(a)) c += '／人感センサーも向く';
      const tm = [...new Set(o.times.map((x) => fmt(x)))].sort((x, y) => tmin(x.padStart(5, '0')) - tmin(y.padStart(5, '0'))).slice(0, 6).join('、');
      h += `<tr><td>${a}</td><td>${o.n}</td><td>${sides.map((x) => x + '（' + o.sides[x] + '）').join('・') || '—'}</td><td>${c}<div class="sub">${[...o.who].join('・')}　${tm}</div></td></tr>`;
    }
    h += '</table><div class="sub" style="margin-top:4px">【推測】窓のない所（廊下・トイレ・WIC など）は、昼でも明かりが要ることがあります。ここでは日の出前・日没後だけを数えています</div>';
  }
  state.box.querySelector('#simdkb').innerHTML = h;
  inval();
}
// ---- 見えない人の札 ----
// その人の 3D の名札が画面に見えていないとき（上から見ていてほかの階にいる・画面の外・中から見て後ろ側・左上の板の下）に出す。
// ほかの階の人は、見ている階の同じ位置（真上・真下）に「2階」などの札を出す。画面の外の人は、その方向の画面の端に矢印つきで出す
const _v = new THREE.Vector3(), _c = new THREE.Vector3();
function indLoop() {
  if (!state || state.box.style.display === 'none') { if (state) state.indRun = false; return; }
  drawInd(); requestAnimationFrame(indLoop);
}
let indSig = '', indLay = null, indLayT = 0;
function drawInd() {
  const d = state.d, cam = d.camera, ind = state.ind;
  if (d.renderer.xr && d.renderer.xr.isPresenting) { ind.style.display = 'none'; indSig = ''; return; }
  if (ind.style.display !== 'block') ind.style.display = 'block';
  if (state.floor === 'both' && !isIn()) { if (indSig !== 'both') { indSig = 'both'; for (const k in state.chips) state.chips[k].style.display = 'none'; } return; }
  const W = innerWidth, H = innerHeight, top = !isIn();
  cam.updateMatrixWorld();
  // 板の位置・大きさは 0.3 秒ごとに測る（毎コマ測ると iPad で重い）
  const now = performance.now();
  if (!indLay || now - indLayT > 300) {
    const bar = document.getElementById('bar');
    indLay = { box: state.box.getBoundingClientRect(), br: bar && bar.style.display !== 'none' && document.body.classList.contains('inside') ? bar.getBoundingClientRect() : null };
    indLayT = now;
  }
  // 時刻・カメラ・画面・板が前のコマと同じなら何もしない（止めて見ているときは軽く）
  const e = cam.matrixWorld.elements, b0 = indLay.box, b1 = indLay.br;
  const sig = state.t.toFixed(2) + state.view + state.floor + W + 'x' + H + e[0].toFixed(4) + e[2].toFixed(4) + e[8].toFixed(4) + e[9].toFixed(4) + e[12].toFixed(3) + e[13].toFixed(3) + e[14].toFixed(3) + cam.fov + b0.right + b0.bottom + (b1 ? b1.top : 0);
  if (sig === indSig) return;
  indSig = sig;
  d.furn.updateMatrixWorld();
  const box = indLay.box, br = indLay.br;
  const yMax = (br && br.height > 0 && br.top > H * 0.3 ? br.top : H) - 16;   // 中から見るときの下の操作の上まで
  const A = { l: 60, r: W - 60, t: 16, b: yMax }, cx = (A.l + A.r) / 2, cy = (A.t + A.b) / 2;
  const babyHeld = state.P && posAt(state.P, 'baby', state.t).carried, put = [];
  for (const p of PEOPLE) {
    const q = posAt(state.P, p.id, state.t), f = state.figs[p.id];
    let c = state.chips[p.id];
    if (!c) { c = state.chips[p.id] = el(`<div class="ind" data-id="${p.id}"><span class="ar"></span><span class="nm"></span><span class="tg"></span></div>`); c.style.borderLeftColor = '#' + p.col.toString(16).padStart(6, '0'); c.querySelector('.ar').style.borderBottomColor = c.style.borderLeftColor; ind.append(c); }
    const hide = () => { if (c.style.display !== 'none') c.style.display = 'none'; };
    if (q.carried || (state.view === 'eye' && p.id === state.sel)) { hide(); continue; }   // 目線で歩いている本人の札は出さない
    const pf = q.h < -0.3 ? 0 : q.h > 1.6 ? 2 : 1;   // 0＝家の外
    const shown = f.visible && f.userData.lab && f.userData.lab.visible;
    // 札を出す目標の点：見えている人は名札の位置、ほかの階の人は見ている階の同じ平面位置
    if (shown) f.userData.lab.getWorldPosition(_v);
    else d.furn.localToWorld(_v.set(PX(q.x), state.FL1 + (state.floor === 2 ? FL2 : 0) + 1.2, PZ(q.y)));
    _c.copy(_v).applyMatrix4(cam.matrixWorldInverse); const behind = _c.z > -0.05;
    _v.project(cam);
    let x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H;
    const inView = !behind && x >= 8 && x <= W - 8 && y >= 8 && y <= H - 8;
    const underBox = inView && ((x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) || y > yMax);   // 左上の板・下の操作の陰
    if (shown && inView && !underBox) { hide(); continue; }   // 3D の名札が見えている
    // 札の文字：名前＋（ほかの階なら）階＋部屋
    const where = N[q.walking ? q.on[1] : (q.seg.node === 'mom' ? 'kitchen' : q.seg.node)];
    const room = (where ? where[3] : '').replace(/（.*/, '');
    const curF = top ? state.floor : (d.furn.worldToLocal(cam.getWorldPosition(_c)).y - state.FL1 > 2.6 ? 2 : 1);   // 中から見るときは、目のある階
    const fl = pf === 0 ? '外' : pf !== curF ? pf + '階' : '';
    const nm = p.name.replace(/（.*/, '') + (p.id === 'mama' && babyHeld ? '・赤ちゃん' : '');
    const tg = (fl && !room.startsWith(fl) ? fl + ' ' : '') + (q.walking ? '→' : '') + room;
    const key = nm + '|' + tg;
    if (c.dataset.k !== key) { c.querySelector('.nm').textContent = nm; c.querySelector('.tg').textContent = tg; c.dataset.k = key; c._w = 0; }
    let ang = null;   // 矢印の向き（画面の端に出すとき）
    if (!inView || underBox) {
      // 画面の中心から目標への方向に、端まで寄せる（後ろ側は向きを反転）
      let dx = (_v.x) * (behind ? -1 : 1), dy = (-_v.y) * (behind ? -1 : 1);
      if (behind && Math.hypot(dx, dy) < 1e-3) dy = 1;
      const mx = (A.r - A.l) / 2 - 10, my = (A.b - A.t) / 2 - 10;
      const s = Math.min(mx / Math.max(1e-6, Math.abs(dx * W / 2)), my / Math.max(1e-6, Math.abs(dy * H / 2)));
      if (!inView) { x = cx + dx * W / 2 * s; y = cy + dy * H / 2 * s; }
      ang = Math.atan2(dy * H, dx * W);
    }
    // 左上の板・下の操作に重ならないようにずらす
    x = Math.max(A.l, Math.min(A.r, x)); y = Math.max(A.t, Math.min(A.b, y));
    if (x >= box.left - 50 && x <= box.right + 50 && y >= box.top - 14 && y <= box.bottom + 14) {
      if (box.right + 60 < W - 60 && (box.right - x < box.bottom - y || box.bottom + 20 > yMax)) x = box.right + 60; else y = box.bottom + 16;
    }
    const ar = c.querySelector('.ar'), rot = ang === null ? 'none' : `rotate(${(ang * 180 / Math.PI + 90).toFixed(0)}deg)`;
    if (c._rot !== rot) { c._rot = rot; c.classList.toggle('pin', ang === null); ar.style.display = ang === null ? 'none' : ''; if (ang !== null) ar.style.transform = rot; }
    if (c.style.display !== 'flex') c.style.display = 'flex';
    if (!c._w) { c._w = c.offsetWidth + 4; c._h = c.offsetHeight + 3; }   // 文字が変わったときだけ測る
    put.push({ c, x, y, w: c._w, h: c._h });
  }
  // 札どうしが重なるときは、下へずらす（同じ部屋に何人もいるとき）
  // 画面の上半分にある札は下へ、下半分にある札は上へずらす（端からはみ出さないように）
  for (const up of [false, true]) {
    const g = put.filter((o) => (o.y > cy) === up).sort((a, b) => up ? b.y - a.y : a.y - b.y);
    for (let i = 0; i < g.length; i++) for (let j = 0; j < i; j++) {
      const a = g[j], b = g[i];
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) { b.y = a.y + (up ? -1 : 1) * (a.h + b.h) / 2; j = -1; }
    }
  }
  for (const o of put) { const tr = `translate(${o.x.toFixed(0)}px,${o.y.toFixed(0)}px) translate(-50%,-50%)`; if (o.c.style.transform !== tr) o.c.style.transform = tr; }
}
// ---- 重さ対策 ----
// （影を毎コマ作り直すのを止めても、測ると速さは変わらなかった〔11/28、AO あり 26.5→27.1ms〕ので、影はそのまま）
// 画質：再生中に 1コマ 45ms（毎秒 22コマ）より遅い状態が約1秒続いたら、陰影の仕上げ（AO）を切る → それでも遅ければ細かさを下げる。閉じたら元に戻す
const Q = { avg: 0, slow: 0, pr: null, ao: false };
function perfWatch(ms) {
  if (ms > 400 || ms <= 0) return;   // 止めていた間・タブを切り替えた後は数えない
  Q.avg = Q.avg ? Q.avg * 0.9 + ms * 0.1 : ms;
  Q.slow = Q.avg > 45 ? Q.slow + 1 : 0;
  if (Q.slow > 25) { Q.slow = 0; Q.avg = 0; lowerQuality(); }
}
function lowerQuality() {
  const r = state.d.renderer, ao = document.getElementById('ao'), q = state.box.querySelector('#simq');
  if (ao && ao.checked) { ao.checked = false; ao.dispatchEvent(new Event('change')); Q.ao = true; }
  else if (r.getPixelRatio() > 1) { if (Q.pr === null) Q.pr = r.getPixelRatio(); r.setPixelRatio(Math.max(1, r.getPixelRatio() - 0.5)); }
  else return;
  q.style.display = ''; q.textContent = '動きが重いので、画質を少し下げています（閉じると元に戻ります）';
}
function restoreQuality() {
  const r = state.d.renderer, ao = document.getElementById('ao');
  if (Q.ao && ao) { ao.checked = true; ao.dispatchEvent(new Event('change')); }
  if (Q.pr !== null) r.setPixelRatio(Q.pr);
  Q.ao = false; Q.pr = null; Q.avg = 0; Q.slow = 0;
  const q = state.box.querySelector('#simq'); q.style.display = 'none';
}
function loop() {
  if (!state || !state.play) return;
  const now = performance.now(), dt = (now - state.last) / 1000; state.last = now;
  perfWatch(dt * 1000);
  let spd = +state.box.querySelector('#simspd').value;   // 1秒で何分進めるか（60倍＝1秒で1分）
  if (state.view === 'eye' && posAt(state.P, state.sel, state.t).walking) spd = 1;   // 目線で歩くときは、歩いている間だけ実際の速さ
  state.t += dt * spd / 60; const end = rng()[1];
  if (state.t >= end) { state.t = end; state.play = false; setPlayBtn(); setTimeout(() => sunSync(true), 0); if (!state.rng && !state.box.classList.contains('min')) state.box.querySelector('#simres').open = true; }   // 通しで見終わったときだけ結果を開く
  update();
  requestAnimationFrame(loop);
}
function open() {
  if (!state && !build()) return;
  if (state.box.style.display !== 'block') {   // 開く前の見方（外から／中から・カメラの位置）を覚えておき、終わったら戻す（12/4）
    const d = state.d, o = d.orbit;
    state.cam0 = { inside: !!d.inside.on, pos: d.camera.position.clone(), tgt: o ? o.target.clone() : null, yaw: d.inside.yaw, pitch: d.inside.pitch, vp: d.inside.vp };
  }
  state.box.style.display = 'block'; state.root.visible = true;
  const ui = document.getElementById('ui'); if (ui) { state.uiDisp = ui.style.display; ui.style.display = 'none'; }   // スマホで重ならないように、説明の板は隠す
  window._design && window._design.closePop && window._design.closePop(); window._store && window._store.closePop && window._store.closePop();   // 下に出ている色選び・収納の板は閉じる
  if (!state.P) loadScene('am'); else { applyView(true); sunSync(true); }
  if (!state.indRun) { state.indRun = true; requestAnimationFrame(indLoop); }
  labelBtns();
}
function close() {
  if (state.view === 'eye') { state.view = 'auto'; for (const b of state.box.querySelectorAll('[data-view]')) b.classList.toggle('on', b.dataset.view === 'auto'); }
  eyeOff(); restoreQuality(); if (window._light) window._light.setOcc(null);
  if (state.tags) for (const t of state.tags) t.style.display = 'none';
  const ui = document.getElementById('ui'); if (ui && !state.d.inside.on) ui.style.display = state.uiDisp || '';
  state.play = false; sunRestore(); state.box.style.display = 'none'; state.root.visible = false; state.ind.style.display = 'none'; state.d.renderer.clippingPlanes = []; lastFloor = null; state.d.applySun && state.d.applySun(); inval();   // 日の当たる床の面積は閉じてから計算し直す
  restoreCam();
  labelBtns();
}
// 終わったら、自分で動かす見方に戻す（12/4）
// ・上から見ていたとき：開く前の見方（外から＝その位置、中から＝その立ち位置と向き）へ戻す
// ・「中から」「目線で歩く」で終えたとき：その場所のまま、中から自分で歩ける状態にする（下の操作も出す）
function restoreCam() {
  const d = state.d, c = state.cam0, ui = document.getElementById('ui'), bar = document.getElementById('bar');
  if (d.inside.on) { if (bar) bar.style.display = 'block'; if (ui) ui.style.display = 'none'; return; }
  if (c && c.inside) {
    d.enterInside();
    if (d.goVP && c.vp != null) d.goVP(c.vp);
    d.camera.position.copy(c.pos); d.inside.yaw = c.yaw; d.inside.pitch = c.pitch;
  } else if (d.orbit) {
    if (c) { d.camera.position.copy(c.pos); if (c.tgt) d.orbit.target.copy(c.tgt); } else { d.camera.position.set(6, 9, 22); d.orbit.target.set(0, 2.5, 0); }
    d.orbit.enabled = true; d.orbit.update();
    if (ui) ui.style.display = state.uiDisp || '';
  }
  d.drawHud && d.drawHud(); inval();
}
// 開いている間は、入口のボタンを「終わる」に変える
function labelBtns() {
  const on = !!state && state.box.style.display !== 'none';
  for (const b of document.querySelectorAll('.simopen')) { b.textContent = on ? b.dataset.on : b.dataset.label; b.classList.toggle('on', on); }
}
function toggle() { if (state && state.box.style.display !== 'none') close(); else open(); }
// ボタンを置く（外から見るときの左の板と、中から見るときの下の操作）
function addButtons() {
  const ui = document.getElementById('ui'), bar = document.querySelector('#bar #exit');
  if (!ui || !bar) return setTimeout(addButtons, 500);
  const b1 = document.createElement('button'); b1.textContent = '暮らしの動き（朝・夜）'; b1.style.cssText = 'margin:6px 0;font-weight:600';
  b1.className = 'simopen'; b1.dataset.label = b1.textContent; b1.dataset.on = '✕ 暮らしの動きを終わる（自分で動かす）'; b1.onclick = toggle; const sub = ui.querySelector('p.sub'); (sub ? sub.parentNode.insertBefore(b1, sub.nextSibling) : ui.prepend(b1));
  const b2 = document.createElement('button'); b2.textContent = '暮らしの動き'; b2.className = 'simopen'; b2.dataset.label = b2.textContent; b2.dataset.on = '✕ 終わる'; b2.onclick = toggle; bar.parentNode.insertBefore(b2, bar);
}
addButtons();
(function hook() { const d = window._dbg; if (d && d.setRenderHook) d.setRenderHook(() => splitRender()); else setTimeout(hook, 300); })();
window._sim = { viewFloor: () => (state && !isIn() ? state.floor : null), open, close, plan, analyze, SCEN, SCENES, PEOPLE, N, route, loadScene, darkStudy, perfWatch, isOpen: () => !!state && state.box.style.display !== 'none', playing: () => !!state && state.play && state.box.style.display !== 'none' };
