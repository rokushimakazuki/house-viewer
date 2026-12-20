// 電気（コンセント・スイッチ）と付箋（12/5）。右下の「電気・付箋」を押している間だけ、タップで置ける。
// ・電気：壁をタップ＝今選んでいる種類をその壁に置く（高さは「標準の高さ」か、タップした高さ）。置いた物をタップ＝選ぶ（高さ・種類・メモ・移す・消す）
// ・付箋：気になる所をタップ → 文字を書いて「貼る」。一覧から、その付箋を貼ったときの見え方に戻れる
// ・「平面図と一覧」：番号を付けた平面図（間取りの線は madori_u.html の 11/27 のデータ）と一覧を1枚の画像にする。一覧は文字でもコピーできる
// 置いた物はこの端末に覚えておく（localStorage 'elec_u'・'note_u'）。位置は家具の置き場（furn）の中の m
import * as THREE from 'three';

const FL1 = 0.59, PLANQ = '1205b', P1205 = PLANQ === '1205' || PLANQ === '1205b', P1205B = PLANQ === '1205b';
const toPlan = (L) => ({ x: L.x * 100 + 477.75, y: L.z * 100 + 409.5 });
// 種類と標準の高さ（床から、cm。一般的な目安。置いた後で 5cm ずつ変えられる）
const TYPES = [
  { id: 'out', name: 'コンセント（2口）', short: 'コンセント', h: 25, col: 0x2b7bd6 },
  { id: 'usb', name: 'コンセント（USB付き）', short: 'USB付き', h: 25, col: 0x16a6c6 },
  { id: 'high', name: 'コンセント（高め：カウンター・机の上）', short: '高めのコンセント', h: 100, col: 0x5a49d6 },
  { id: 'ac', name: 'エアコン（室内機と専用コンセント）', short: 'エアコン', h: 210, col: 0x9b4fc0 },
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

// ---- 最初から置いておく案（12/5 見直し v3）。住宅の電気計画の目安と家族の暮らし方から考えた案で、まだ何も決まっていない【推測】。動かす・消す・足すは自由 ----
// 根拠：内線規程（部屋ごとのコンセントの数・台所/洗面/トイレはアース付き）、エアコンの据付説明書（床から1.8m以上・天井や横の壁とのすき間・油煙を避ける）、
// 子どもの事故防止（消費者庁・国民生活センター：差し込み口のいたずら・充電ケーブル・ベッドと壁のすき間）。位置は 3D の家の壁に当てて求めた
// [種類, 高さcm, x, z, 床の高さ fy, 向き ry, nx, nz, 階, 部屋, 壁, メモ, (天板なら {top:1})]（x・z・fy は家具の置き場 furn の中の m）
// エアコン（ac）の印は専用コンセント。室内機はその左（壁に向かって）に付く。LDK は2台（北：ダイニングの西の壁／南：吹抜けの北の縁の東の角・高さ約2.6m）
// 12/5 v5：テレビのふかし壁（x 936〜948）をキッチン側の冷蔵庫の壁（y 233）まで伸ばしたので、そこにあった印をふかし壁の面（x 4.578）へ
// テレビは壁掛け（12/5 v4）：電源とアンテナは画面の裏（50〜75インチのどれでも隠れる高さ・位置）。下のニッチのコンセントとは空配管でつなぐ
const DEF_VER = 7;
const DEFAULTS = [
  // 1階：玄関・ホール・トイレ
  ['sw', 110, -3.178, -2.651, 0.47, 0, 0, 1, 1, '玄関', '北の壁', '玄関・ポーチの照明（入ってすぐ。ホールは人感センサー）'],
  ['high', 100, -1.647, -2.595, 0.59, -1.5708, -1, 0, 1, 'シューズクローク', '東の壁', '電動自転車の電池・靴の乾燥機（棚の上で充電。床に充電器を置かない）'],
  ['out', 25, -4.698, -1.095, 0.59, 1.5708, 1, 0, 1, 'ホール', '西の壁', '掃除機（玄関・ホール・書斎）'],
  ['sw', 100, -3.358, 1.405, 0.59, 1.5708, 1, 0, 1, 'ホール', '西の壁', '1階トイレの照明・換気（子どもも届く100cm）'],
  ['out', 40, -4.698, 1.205, 0.59, 1.5708, 1, 0, 1, '1階トイレ', '西の壁', '温水洗浄便座（アース付き）・冬の小さな暖房'],
  // 1階：LDK
  ['sw', 110, -2.449, -0.695, 0.59, 1.5708, 1, 0, 1, 'LDK（入口・中ほど）', '西の壁', 'LDK・和室・吹抜けのファン・階段（3路）。寝る前にここで全部消せる'],
  ['usb', 115, 4.578, -1.045, 0.59, -1.5708, -1, 0, 1, 'LDK（入口・中ほど）', '東の壁（木のふかし壁）', '家族のスマホ充電（2歳の手が届く110cmより上。ふかし壁なので、ここを小さなニッチにもできる【推測】）'],
  ['ac', 210, -1.539, -3.935, 0.59, 1.5708, 1, 0, 1, 'ダイニング', '西の壁', 'LDK北のエアコン（ダイニング・キッチン用。4.0〜5.0kW・200V【推測】。東へ送風。レンジフードから約4.5m。室外機は北）'],
  ['ic', 145, -1.539, -2.095, 0.59, 1.5708, 1, 0, 1, 'ダイニング', '西の壁', 'インターホンの親機（画面の中心145cm。食卓からも、玄関への通り道からも見える）'],
  ['out', 25, -1.539, -2.795, 0.59, 1.5708, 1, 0, 1, 'ダイニング', '西の壁', '加湿器・空気清浄機・掃除機'],
  ['high', 105, 1.623, -4.016, 0.59, 0, 0, 1, 1, 'キッチン', '北の壁', '電子レンジ（専用回路・アース付き）'],
  ['high', 105, 2.522, -4.016, 0.59, 0, 0, 1, 1, 'キッチン', '北の壁', '炊飯器・電気ケトル（専用回路。ケトルは奥に置き、コードを垂らさない）'],
  ['high', 105, 3.422, -4.016, 0.59, 0, 0, 1, 1, 'キッチン', '北の壁', 'トースター・コーヒー（専用回路。朝の同時使用でブレーカーを落とさない）'],
  ['high', 100, 4.272, -4.016, 0.59, 0, 0, 1, 1, 'キッチン', '北の壁', 'パントリー：コードレス掃除機の充電・家電の置き場'],
  ['high', 195, 4.698, -2.095, 0.59, -1.5708, -1, 0, 1, 'キッチン', '東の壁', '冷蔵庫の専用（アース付き・冷蔵庫の上）'],
  ['high', 80, 1.169, -2.045, 0.59, -1.5708, -1, 0, 1, 'キッチン', 'アイランドの西の端（食卓の横）', 'ホットプレート（専用回路。食卓のすぐ横で、床をコードが渡らない）'],
  ['usb', 80, 1.169, -2.345, 0.59, -1.5708, -1, 0, 1, 'キッチン', 'アイランドの西の端（食卓の横）', '食卓の横：スマホ・宿題のスタンド・パソコン（リビング学習・妻の軽い仕事）'],
  ['out', 25, 3.522, -1.501, 0.59, 0, 0, 1, 1, 'LDK（入口・中ほど）', 'アイランドの南の面', 'ロボット掃除機の基地（LDKの真ん中・前が開いている）'],
  ['ac', 280, 4.572, -0.45, 0.59, 0, 0, 1, 1, 'リビング', '北の面（吹抜けの縁の下がり壁・キッチンとの境の上）', 'LDK南のエアコン（リビング・和室用。5.6kW・200V【推測】。吹抜けの北の縁（2階の床の高さの面）の東の角に寄せる。室内機は床から約2.55〜2.85mで、南のリビングへ吹く。裏は2階の床の梁なので穴は開けず、配管は右横から東の外壁へ出す【推測】。暖房の暖かい空気はシーリングファンで下ろす。フィルター掃除に脚立が要るので、自動お掃除付きが楽【推測】。室外機は東）'],
  ['tv', 95, 4.578, 0.705, 0.59, -1.5708, -1, 0, 1, 'リビング', '東の壁', 'テレビのアンテナ・LAN（壁掛けテレビの画面の裏）'],
  ['out', 95, 4.578, 1.205, 0.59, -1.5708, -1, 0, 1, 'リビング', '東の壁', '壁掛けテレビの電源（画面の裏。下のニッチと空配管でつなぎ、HDMI・アンテナ線を壁の中に通す）'],
  ['out', 45, 4.688, 1.205, 0.59, -1.5708, -1, 0, 1, 'リビング', '東の壁（テレビの下のニッチ）', 'ニッチの中：レコーダー・ゲーム機（4口。テレビの裏と空配管でつなぐ）'],
  ['out', 25, 4.578, -0.195, 0.59, -1.5708, -1, 0, 1, 'リビング', '東の壁', '季節家電・掃除機・ホットカーペット（テレビの壁の北の端）'],
  ['usb', 25, 1.343, 2.196, 0.59, 3.1416, 0, -1, 1, 'リビング', '南の壁', 'ソファの横（スマホの充電）'],
  // 1階：和室・階段下・書斎
  ['sw', 110, -1.539, 0.555, 0.83, 1.5708, 1, 0, 1, '和室', '西の壁', '和室の照明（上がってすぐ手が届く）'],
  ['out', 25, -1.288, 2.196, 0.83, 3.1416, 0, -1, 1, '和室', '南の壁', '帰省のときの充電・掃除機（シャッター付き）'],
  ['out', 25, -1.539, 1.445, 0.83, 1.5708, 1, 0, 1, '和室', '西の壁', '扇風機・暖房（シャッター付き。おもちゃ棚の南で隠れない）'],
  ['tv', 40, -2.449, 1.905, 0.83, 1.5708, 1, 0, 1, '収納(1)（階段下）', '西の壁', '光回線・Wi-Fiルーター・情報分電盤（家の真ん中）'],
  ['out', 40, -2.449, 2.155, 0.83, 1.5708, 1, 0, 1, '収納(1)（階段下）', '西の壁', '光回線の機械・ルーターの電源'],
  ['high', 85, -4.378, 4.016, 0.59, 3.1416, 0, -1, 1, '書斎', '南の壁', '机の上：パソコン・モニター・スタンド'],
  ['tv', 85, -3.777, 4.016, 0.59, 3.1416, 0, -1, 1, '書斎', '南の壁', 'LAN（机の上の高さ）'],
  ['sw', 110, -3.478, 2.329, 0.59, 0, 0, 1, 1, '書斎', '北の壁', '書斎の照明（入口の横）'],
  ['out', 25, -2.582, 2.555, 0.59, -1.5708, -1, 0, 1, '書斎', '東の壁', '扇風機・掃除機（ベンチの北で隠れない）'],
  ['ac', 210, -4.698, 2.985, 0.59, 1.5708, 1, 0, 1, '書斎', '西の壁', '書斎のエアコン【追加のおすすめ】（2.2kW・100V。外壁3面の小さな部屋で運動もする。室外機は西）'],
  // 2階：水回り・廊下・ランドリー・WIC
  ['high', 110, -4.698, -1.945, 3.593, 1.5708, 1, 0, 2, '洗面所', '西の壁', 'ドライヤー・電動歯ブラシ（アース付き。鏡と重ならない所）'],
  ['sw', 110, -2.928, -1.27, 3.593, 0, 0, 1, 2, '2階の廊下', '北の壁', '洗面所の照明（入る手前）'],
  ['high', 100, -3.789, -3.495, 3.593, 1.5708, 1, 0, 2, '脱衣所', '西の壁', '脱衣所の暖房（ヒートショック対策・アース付き。水がかかりにくい高さ）'],
  ['sw', 110, -3.011, -3.245, 3.593, -1.5708, -1, 0, 2, '脱衣所', '東の壁', '浴室の照明・換気（脱衣所は人感センサー）'],
  ['out', 40, -0.737, -1.515, 3.593, -1.5708, -1, 0, 2, '2階トイレ', '東の壁', '温水洗浄便座（アース付き）'],
  ['sw', 100, -1.377, -1.311, 3.593, 0, 0, 1, 2, '2階の廊下', '北の壁', '2階トイレの照明・換気（夜中に子どもが一人で点けられる100cm）'],
  ['out', 25, 1.222, -1.311, 3.593, 0, 0, 1, 2, '2階の廊下', '北の壁', '掃除機・Wi-Fi中継機の電源'],
  ['tv', 25, 0.823, -1.311, 3.593, 0, 0, 1, 2, '2階の廊下', '北の壁', 'Wi-Fi中継機のLAN（1階のルーターから有線で。寝室まで電波を届ける）'],
  ['sw', 110, -3.358, 0.355, 3.593, 1.5708, 1, 0, 2, '2階の廊下（階段の上）', '西の壁', '階段の照明（1階と2階の3路）・足元灯は人感センサー'],
  ['high', 125, -4.698, 0.025, 3.593, 1.5708, 1, 0, 2, 'ランドリー', '西の壁', 'ドラム式洗濯乾燥機（専用回路・アース付き。水がかからない上）'],
  ['high', 100, -4.698, 1.805, 3.593, 1.5708, 1, 0, 2, 'ランドリー', '西の壁', '除湿機・サーキュレーター・アイロン'],
  ['sw', 110, -3.467, 1.505, 3.593, -1.5708, -1, 0, 2, 'ランドリー', '東の壁', 'ランドリーの照明'],
  ['sw', 110, -4.698, 2.055, 3.593, 1.5708, 1, 0, 2, 'ランドリー', '西の壁', 'WICの照明（人感センサーでも）'],
  ['out', 25, -2.126, 3.105, 3.593, -1.5708, -1, 0, 2, 'WIC', '東の壁', '除湿機（WICの湿気対策）'],
  // 2階：洋室（洋室1・2は将来の子ども部屋。エアコンは入居時は穴と専用回路だけでもよい）
  ['sw', 110, -0.578, -0.401, 3.593, 0, 0, 1, 2, '洋室1', '北の壁', '洋室1の照明（入口の横）'],
  ['ac', 210, 0.052, 2.196, 3.593, 3.1416, 0, -1, 2, '洋室1', '南の壁', '洋室1のエアコン（2.2kW。入居時は穴と専用回路だけでも。頭の上から足元へ吹く。室外機は南）'],
  ['usb', 60, -0.098, 2.196, 3.593, 3.1416, 0, -1, 2, '洋室1', '南の壁', '枕元（南枕のベッドの西の横。サイドテーブルの高さ。ヘッドボードの裏に隠れない）'],
  ['high', 85, -1.539, 1.605, 3.593, 1.5708, 1, 0, 2, '洋室1', '西の壁', '将来の学習机（スタンド・パソコン。窓が左で手元が暗くならない）'],
  ['out', 25, 0.823, -0.401, 3.593, 0, 0, 1, 2, '洋室1', '北の壁', '掃除機・加湿器（ベッドの足元側）'],
  ['sw', 110, 0.223, -1.419, 3.593, 3.1416, 0, -1, 2, '洋室2', '南の壁', '洋室2の照明（入口の横）'],
  ['ac', 210, 1.952, -4.016, 3.593, 0, 0, 1, 2, '洋室2', '北の壁', '洋室2のエアコン（2.2kW。入居時は穴と専用回路だけでも。窓の東。室外機は北）'],
  ['usb', 60, -0.628, -2.845, 3.593, 1.5708, 1, 0, 2, '洋室2', '西の壁', '枕元（西枕のベッドの南の横。ヘッドボードの裏に隠れない）'],
  ['high', 85, 1.993, -2.395, 3.593, -1.5708, -1, 0, 2, '洋室2', '東の壁', '将来の机（先に妻の仕事机、のちに息子の学習机）'],
  ['out', 25, -0.628, -1.795, 3.593, 1.5708, 1, 0, 2, '洋室2', '西の壁', '掃除機・加湿器（入口の近く）'],
  ['sw', 110, 2.102, -1.545, 3.593, 1.5708, 1, 0, 2, '洋室3（寝室）', '西の壁', '寝室の照明（調光・リモコンも）'],
  ['ac', 210, 4.698, -0.595, 3.593, -1.5708, -1, 0, 2, '洋室3（寝室）', '東の壁', '寝室のエアコン（2.5kW。頭側から足元へ送風。室外機は東、物置の南）'],
  ['usb', 90, 4.698, -3.745, 3.593, -1.5708, -1, 0, 2, '洋室3（寝室）', '東の壁', '枕元・北側の大人（ヘッドボード78cmの上。シャッター付き。真ん中で寝る子どもから離す）'],
  ['usb', 90, 4.698, -1.195, 3.593, -1.5708, -1, 0, 2, '洋室3（寝室）', '東の壁', '枕元・南側の大人（ヘッドボード78cmの上。シャッター付き。真ん中で寝る子どもから離す）'],
  ['high', 190, 2.102, -2.095, 3.593, 1.5708, 1, 0, 2, '洋室3（寝室）', '西の壁', '見守りカメラ（足元側の高い所から3台のベッドを見渡す。寝かしつけ後に1階で確認）'],
  ['out', 25, 3.223, -0.509, 3.593, 3.1416, 0, -1, 2, '洋室3（寝室）', '南の壁', '加湿器・空気清浄機'],
  // ロフト
  ['out', 25, 4.698, 0.905, 4.643, -1.5708, -1, 0, 'L', 'ロフト', '東の壁', 'ロフトの照明・扇風機（夏は熱がたまる）'],
];
const rowObj = ([t, h, x, z, fy, ry, nx, nz, fl, room, wall, memo, ex]) => ({ t, h, memo, x, z, fy, ry, nx, nz, fl, room, wall, def: 1, ...(ex || {}) });
function addDefaults() {
  let u = elec.reduce((m, q) => Math.max(m, q.u), 0);
  for (const r of DEFAULTS) elec.push({ u: ++u, ...rowObj(r) });
}
// 最初の案を新しくしたとき（12/5 v3）：前の案のまま（場所・高さ・メモが同じ）の印は、新しい案に入れ替える。
// 動かした・高さやメモを直した印は「自分で置いた物」として残す。自分で足した印はそのまま
const OLD_DEF = 'sw,110,-3.178,-2.651|out,25,-4.698,-1.095|high,100,-2.878,-3.295|sw,110,-2.449,-0.695|ic,145,-1.539,-2.095|out,40,-4.698,1.205|sw,110,-3.358,1.365|high,85,-4.178,4.016|tv,25,-3.178,4.016|sw,110,-3.478,2.329|out,25,-2.582,2.905|out,25,-0.278,2.196|sw,110,-1.539,0.905|tv,40,-2.449,1.905|usb,25,-1.539,-2.595|high,105,1.623,-4.016|high,105,2.522,-4.016|high,105,3.422,-4.016|high,195,4.698,-2.095|out,80,1.169,-1.745|tv,25,4.578,0.805|out,25,4.578,1.305|usb,25,1.323,2.196|out,25,4.572,2.196|ac,210,4.698,-0.795|out,40,-0.737,-1.515|sw,110,-1.377,-1.311|high,110,-4.698,-1.945|sw,110,-3.011,-1.495|high,100,-3.789,-3.495|sw,110,-3.011,-3.245|high,125,-4.698,0.025|high,100,-4.698,1.805|sw,110,-3.467,1.505|sw,110,-4.698,2.055|out,25,-2.126,3.105|out,25,1.222,-1.311|sw,110,-3.358,0.355|sw,110,-0.578,-0.401|usb,25,0.623,-0.401|out,25,-1.539,1.505|ac,210,0.823,2.196|sw,110,0.323,-1.419|usb,25,-0.628,-3.495|out,25,1.993,-2.095|ac,210,1.623,-4.016|sw,110,2.102,-1.545|usb,60,4.698,-2.915|usb,60,4.698,-1.875|ac,210,2.422,-4.016|out,25,3.422,-0.509|out,25,4.698,0.905|ic,145,-1.978,-1.766'
  .split('|').map((s) => s.split(',')).map(([t, h, x, z]) => ({ t, h: +h, x: +x, z: +z }));
const OLD_MEMO = new Set('1bruoh 1aftexa 1jb1bnw 1017tzk 1md58c4 1lbs4rg 1mnvdon v1b78w 1uisqlo 1grpqe rk6vqb 1tedria 1m81qzh 1gi7l5h 13mzrxw 13tzmfj lru5s1 csmvbv 1lya2hs r5m0pr 7msus1 ygfslh rvnrtk 9t0i42 1s3zk0f z0sp7n mi5iwr 1csvodp 3bs6xl 12nn7te 6hdb3c 4lvqcb cqurtw 1qvgc4i 1r943bt 6pccn0 8jmasi 15p9g90 1ju6nsv p0xes5 1meodvw 12g9hgj 2g1bsl 1hjzp59 17nyted 1t073wv 1498nt0 1nw93wl 18i31a3 evckoe'.split(' '));
const memoHash = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) | 0; return (h >>> 0).toString(36); };
let defNote = '';
// v3〜v6 → v7（12/5 テレビを壁掛けに／ふかし壁をキッチン側へ伸ばす／LDK南のエアコンを吹抜けの北の縁の東の角へ）：前の案のまま（場所・高さ・メモが同じ）の印だけ
// 新しい案に直す。番号は変えない。直していた印はそのまま（新しい案は足さない）。[前の 種類,高さ,x,z／今の案の 種類,高さ,x,z／前のメモ]。前が null の行は足すだけ
const USB_MEMO = '家族のスマホ充電（ニッチ。2歳の手が届く110cmより上）';
const FROM = {};
FROM[6] = [
  ['ac,280,4.698,0.565', 'ac,280,4.572,-0.45', 'LDK南のエアコン（リビング・和室用。5.6kW・200V【推測】。テレビの左上、吹抜けの白い壁の高い所：室内機は床から約2.55〜2.85m。冷房の冷たい風は上から部屋に広がる。暖房の暖かい空気は上にたまりやすいので、シーリングファンで下ろす【推測】。フィルター掃除に脚立が要るので、自動お掃除付きが楽【推測】。レンジフードから約2.5m。室外機は東）'],
];
FROM[5] = [
  ['ac,210,4.578,-0.645', 'ac,280,4.572,-0.45', 'LDK南のエアコン（リビング・和室用。5.6kW・200V【推測】。テレビの左上、木のふかし壁に。配管はふかし壁の中を通せる【推測】。風は西から南西のリビング・和室へ。レンジフードから約1.6m：油煙はフードがほぼ吸うが、フィルターの掃除はこまめに【推測】。室外機は東）'],
];
FROM[4] = [
  ['ac,210,4.698,-0.645', 'ac,280,4.572,-0.45', 'LDK南のエアコン（リビング・和室用。5.6kW・200V【推測】。テレビの左の白い壁。風は西から南西のリビング・和室へ。レンジフードから約1.6m：油煙はフードがほぼ吸うが、フィルターの掃除はこまめに【推測】。室外機は東）'],
  ['usb,115,4.698,-1.045', 'usb,115,4.578,-1.045', USB_MEMO],
];
FROM[3] = [
  ['ac,210,4.578,0.515', 'ac,280,4.572,-0.45', 'LDK南のエアコン（リビング・和室用。5.6kW・200V【推測】。テレビの上の北寄り。風は北西へ。室外機は東）'],
  ['usb,115,4.698,-1.045', 'usb,115,4.578,-1.045', USB_MEMO],
  ['tv,25,4.578,0.705', 'tv,95,4.578,0.705', 'テレビのアンテナ・LAN（壁掛けなら画面の裏へ空配管）'],
  ['out,25,4.578,1.205', 'out,95,4.578,1.205', 'テレビ・レコーダー・ゲーム（4口がおすすめ）'],
  ['out,25,4.578,-0.195', 'out,25,4.578,-0.195', '季節家電・掃除機・ホットカーペット（テレビボードに隠れない）'],
  [null, 'out,45,4.688,1.205'],
];
const defVer = +(localStorage.getItem('elec_def_u') || 0);
if (defVer < DEF_VER) {
  let kept = 0;
  if (FROM[defVer]) {
    let u = elec.reduce((m, q) => Math.max(m, q.u), 0);
    for (const [o, n, memo] of FROM[defVer]) {
      const row = DEFAULTS.find((r) => r.slice(0, 4).join(',') === n);
      if (!row) continue;
      if (!o) { elec.push({ u: ++u, ...rowObj(row) }); continue; }
      const [t, h, x, z] = o.split(','), q = elec.find((e) => e.def && e.t === t && e.h === +h && Math.abs(e.x - x) < 0.005 && Math.abs(e.z - z) < 0.005);
      if (q && q.memo === memo) Object.assign(q, rowObj(row));
      else if (q) kept++;
    }
    defNote = '12/5 ' + (defVer < 4 ? 'テレビを壁掛けにしました。' : '') + (defVer < 5 ? 'テレビのふかし壁をキッチン側まで伸ばしました。' : '') + 'LDK南のエアコンを、吹抜けの北の縁（キッチンとの境の上・東の角）に移しました。' + (kept ? `テレビの壁で直していた ${kept} 個は、そのままにしています` : '');
  } else if (defVer >= 1) {
    elec = elec.filter((q) => {
      if (!q.def) return true;
      const same = OLD_DEF.some((o) => o.t === q.t && o.h === q.h && Math.abs(o.x - q.x) < 0.005 && Math.abs(o.z - q.z) < 0.005) && OLD_MEMO.has(memoHash(q.memo));
      if (same) return false;   // 前の案のまま → 新しい案に入れ替える
      delete q.def; kept++; return true;   // 直していた物は残す
    });
    defNote = `12/5 最初の案を見直しました（${DEFAULTS.length}個）。` + (kept ? `前の案から動かしていた ${kept} 個は、自分で置いた物として残しています。` : '') + '自分で置いた印はそのままです';
    addDefaults();
  } else addDefaults();
  save();
  try { localStorage.setItem('elec_def_u', String(DEF_VER)); } catch (e) { /* 保存できなくても見られる */ }
}
const st = { on: false, tab: 'elec', type: 'out', std: true, sel: null, pending: null, moving: false, msg: '', box: null };
const d = () => window._dbg;
const inval = () => { const x = d(); x && x.ext && x.ext.invalidate && x.ext.invalidate(); };

// ---- 部屋の名前：「平面図と3D」（madori_u.html）の部屋のデータ（910mm の目盛り） ----
let PLAN = null;
const COL = { 'LDK': '#fff3d6', '和室': '#dcebcb', '水回り': '#d5e6f7', '収納': '#e8e2d8', '個室': '#f2ede4', '通路': '#efefef', '階段': '#d0d0d0', '書斎': '#f5e0ec', '外': '#d9d9d9', '吹抜': '#f7f7f7', '半吹抜': '#f7f7f7' };
fetch('madori_u.html').then((r) => r.text()).then((t) => { const m = t.match(/const D = (\{[\s\S]*?\});\s*\n/); if (m) PLAN = JSON.parse(m[1]); }).catch(() => {});
function roomAt(fl, x, y) {
  if (fl === 'L') return 'ロフト'; if (fl === 'G') return '外';
  // 先に照明計画（light_u.js）の部屋：11/27 の水回りの変更と 12/5 案の玄関まわりが入っている。無い所は madori の部屋
  const LR = window._light && window._light.ROOMS;
  if (LR) for (const r of LR) { if (r.fl !== fl) continue; for (const [x0, y0, x1, y1] of r.r) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return r.name; }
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
// エアコンの室内機（幅80・高さ29・奥行23cm くらい【推測】）。コンセントの横に付ける。横に壁・窓があれば反対側、両方ふさがっていたら下
const AC_W = 0.8, AC_H = 0.29, AC_D = 0.23, sideRay = new THREE.Raycaster();
function houseReady() { const x = d(); let ok = false; x && x.rig && x.rig.traverse((o) => { if (!ok && o.isMesh && o.material && o.material.name === 'wall' && !inFurn(o)) ok = true; }); return ok; }
function acSide(e) {
  const x = d(); const tx = e.nz, tz = -e.nx;   // 壁に沿った向き（コンセントの右）
  const free = (s) => {
    const o = x.furn.localToWorld(new THREE.Vector3(e.x + e.nx * 0.12, e.fy + e.h / 100 - 0.1, e.z + e.nz * 0.12));
    sideRay.set(o, new THREE.Vector3(tx * s, 0, tz * s).transformDirection(x.furn.matrixWorld)); sideRay.far = AC_W + 0.12; sideRay.camera = x.camera;   // 名札（Sprite）に当てるのに要る
    return !sideRay.intersectObject(x.rig, true).some((h) => h.object.isMesh && visibleChain(h.object) && !inFurn(h.object));
  };
  return free(-1) ? -1 : free(1) ? 1 : 0;
}
function acUnit(s) {
  const g = new THREE.Group(), cx = s * (AC_W / 2 + 0.07), cy = s ? -AC_H / 2 + 0.05 : -AC_H / 2 - 0.09;
  bx(g, AC_W, AC_H, AC_D, mat(0xf3f3f1), cx, cy, AC_D / 2 + 0.002);
  bx(g, AC_W - 0.08, 0.03, 0.006, mat(0x7d8084), cx, cy - AC_H / 2 + 0.035, AC_D + 0.004);   // 吹き出し口
  bx(g, 0.05, 0.012, 0.004, mat(0x3a9be0, true), cx + AC_W / 2 - 0.07, cy + AC_H / 2 - 0.05, AC_D + 0.004);   // 運転ランプ
  g.traverse((o) => { o.userData.noAO = true; });
  return g;
}
// キッチンの天板（ポップアップのコンセント）：置けるのは天板の上だけ、置ける種類はコンセントだけ
const TOP_MATS = new Set(['counter']), TOP_OK = new Set(['out', 'usb', 'high']);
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
  const ready = houseReady();
  if (!ready && elec.some((e) => e.t === 'ac') && (rebuild.retry = (rebuild.retry || 0) + 1) < 30) setTimeout(rebuild, 1500);   // 家が読めてからエアコンの向きを決め直す
  elec.forEach((e, i) => {
    const g = new THREE.Group(), p = plate(e.t); g.add(p); g.position.set(e.x, e.fy + e.h / 100, e.z); g.rotation.y = e.ry;
    if (e.top) p.rotation.x = -Math.PI / 2;   // 天板に寝かせる
    if (e.t === 'ac' && !e.top) g.add(acUnit(ready ? acSide(e) : -1));
    g.traverse((o) => { o.userData.markU = e.u; });
    const T = TY[e.t] || TYPES[0], lb = textSprite([`${i + 1}　${T.short}　${e.h}cm`], 'rgba(255,255,255,0.93)', '#222', hex(T.col), 0.42);
    lb.center.set(0.5, 0); lb.position.set(0, e.top ? 0.05 : 0.1, 0.02); lb.visible = st.on; lb.userData.markLabel = true; lb.userData.markU = e.u; g.add(lb);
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
function inFurn(o) { const f = d().furn; for (; o; o = o.parent) if (o === f) return true; return false; }
// wallOnly：電気を置くとき。家具・収納・人（furn の中）は通り抜けて、家の壁・キッチンに当てる
function hitAt(cx, cy, skipMine, wallOnly) {
  const x = d(), r = x.renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  x.camera.updateMatrixWorld(); ray.setFromCamera(ndc, x.camera); ray.firstHitOnly = false;
  for (const h of ray.intersectObject(x.rig, true)) {
    const o = h.object; if (!visibleChain(o)) continue;
    const mine = mineOf(o); if (mine) { if (skipMine) continue; return { mine }; }
    if (!o.isMesh || o.userData.person || o.userData.measure) continue;
    if (wallOnly && inFurn(o)) continue;
    const m = o.material; if (m && (m.name === 'glass' || (m.transparent && m.opacity < 0.3))) continue;
    const nW = h.face ? h.face.normal.clone().transformDirection(o.matrixWorld) : new THREE.Vector3(0, 1, 0);
    if (nW.dot(ray.ray.direction) > 0) nW.negate();   // 裏から当たったときも手前を向ける
    const inv = new THREE.Matrix4().copy(x.furn.matrixWorld).invert();
    return { p: x.furn.worldToLocal(h.point.clone()), n: nW.clone().transformDirection(inv), pW: h.point.clone(), nW, mat: m && m.name };
  }
  return null;
}
const FLOOR_MATS = new Set(['floor', 'tatami', 'tile']);
// その点の下の床（高さが分かっている床だけ。カウンターや家具の上は通り抜ける）
function floorOf(pW, nW, pL) {
  const x = d(); dn.set(pW.clone().addScaledVector(nW, 0.05), new THREE.Vector3(0, -1, 0)); dn.far = 6; dn.camera = x.camera;   // 名札（Sprite）に当てるのに要る
  for (const h of dn.intersectObject(x.rig, true)) {
    const o = h.object; if (!o.isMesh || !visibleChain(o) || !h.face || inFurn(o)) continue;
    if (!FLOOR_MATS.has(o.material && o.material.name)) continue;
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
  st.ask = null;
  const h = hitAt(cx, cy, false, st.tab === 'elec' || st.moving); if (!h) return;
  if (h.mine && !st.moving) { st.sel = h.mine; st.tab = h.mine.k === 'e' ? 'elec' : 'note'; st.pending = null; st.msg = ''; selBox(); panel(); return; }
  if (h.mine) return;
  const pl = toPlan(h.p);
  if (st.tab === 'elec' || st.moving) {
    const mv = st.moving && st.sel && st.sel.k === 'e' ? elec.find((q) => q.u === st.sel.u) : null;
    if (Math.abs(h.n.y) > 0.5) {
      if (!isTop(h)) { st.msg = '壁をタップしてください（床・天井には置けません。キッチンの天板は置けます）'; panel(); return; }
      if (!TOP_OK.has(mv ? mv.t : st.type)) { st.msg = 'キッチンの天板に置けるのはコンセントだけです（ポップアップ式など）'; panel(); return; }
    }
    const spot = spotOf(h), fy = spot.fy;
    if (st.moving && st.sel && st.sel.k === 'e') {
      const e = mv;
      if (e) { const wasTop = e.top, keepH = e.h; Object.assign(e, spot); e.h = spot.top ? spot.h : wasTop ? TY[e.t].h : keepH; }
      st.moving = false; st.msg = '移しました';
    } else {
      const h0 = spot.top ? spot.h : st.std ? TY[st.type].h : Math.max(5, Math.round((h.p.y - fy) * 100));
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

// 壁に当たった所 → 電気を置く場所（高さ h は別。床からの高さのまま）
function isTop(h) { return h.n.y > 0.5 && TOP_MATS.has(h.mat); }
function spotOf(h) {
  const pl = toPlan(h.p), fy = floorOf(h.pW, h.nW, h.p), fl = flOf(fy);
  if (isTop(h)) return { x: +h.p.x.toFixed(3), z: +h.p.z.toFixed(3), fy: +fy.toFixed(3), ry: 0, nx: 0, nz: 0, fl, top: 1, h: Math.round((h.p.y - fy) * 100),
    room: roomAt(fl, pl.x, pl.y), wall: 'キッチンの天板（ポップアップ式など）' };
  const nx = h.n.x, nz = h.n.z, L = Math.hypot(nx, nz) || 1;
  return { x: +(h.p.x + nx / L * 0.004).toFixed(3), z: +(h.p.z + nz / L * 0.004).toFixed(3), fy: +fy.toFixed(3), ry: +Math.atan2(nx, nz).toFixed(4), nx: +(nx / L).toFixed(3), nz: +(nz / L).toFixed(3), fl, top: 0,
    room: roomAt(fl, pl.x + nx / L * 15, pl.y + nz / L * 15), wall: wallOf(nx / L, nz / L) };
}

// ---- 置いた電気を指で引っぱる：壁に沿って動く（床・天井の上では止まる）。動かさずに離したら「選ぶ」 ----
// 家の向きを変える操作（見回し・回転）より先に受け取って、ほかへは渡さない
const drag = { u: null, id: null, x: 0, y: 0, moved: false };
window.addEventListener('pointerdown', (e) => {
  if (!st.on || st.moving || !EG || !vis.elec || (e.button != null && e.button > 0)) return;
  const x = d(); if (!x || e.target !== x.renderer.domElement) return;
  const h = hitAt(e.clientX, e.clientY, false, true); if (!h || !h.mine || h.mine.k !== 'e') return;
  e.stopPropagation();
  Object.assign(drag, { u: h.mine.u, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false });
  st.sel = h.mine; st.tab = 'elec'; st.pending = null; selBox();
}, true);
window.addEventListener('pointermove', (e) => {
  if (drag.u == null || e.pointerId !== drag.id) return;
  e.stopPropagation();
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
  drag.moved = true;
  const h = hitAt(e.clientX, e.clientY, true, true); if (!h || h.mine) return;
  const q = elec.find((v) => v.u === drag.u); if (!q) return;
  if (q.top ? !isTop(h) : Math.abs(h.n.y) > 0.5) return;   // 壁の物は壁の上、天板の物は天板の上だけを動く
  const keepH = q.h, sp = spotOf(h); Object.assign(q, sp); q.h = q.top ? sp.h : keepH;
  const g = objOf({ k: 'e', u: q.u }); if (g) { g.position.set(q.x, q.fy + q.h / 100, q.z); g.rotation.y = q.ry; }
  updBox(); inval();
}, true);
function endDrag(e) {
  if (drag.u == null || e.pointerId !== drag.id) return;
  e.stopPropagation();
  const moved = drag.moved; drag.u = null; drag.id = null;
  if (moved) { save(); rebuild(); st.msg = '動かしました'; } else st.msg = '';
  selBox(); panel();
}
window.addEventListener('pointerup', endDrag, true);
window.addEventListener('pointercancel', endDrag, true);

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
  btn(f, vis.elec ? 'おすすめ案の電気を隠す' : 'おすすめ案の電気を出す', () => { vis.elec = !vis.elec; save(); rebuild(); panel(); });
  if (window._zumen) btn(f, window._zumen.on ? '工務店の図面の電気を隠す' : '工務店の図面の電気（12/4）を出す', () => { window._zumen.set(!window._zumen.on); panel(); }, window._zumen.on ? 'on' : '');
  btn(f, vis.note ? '付箋を隠す' : '付箋を出す', () => { vis.note = !vis.note; save(); rebuild(); panel(); });
  pn.append(f);
}
function elecPanel() {
  const e = st.sel && st.sel.k === 'e' && elec.find((q) => q.u === st.sel.u);
  if (e) {
    const i = elec.indexOf(e), T = TY[e.t], b = el('div', null, 'row');
    b.append(el('div', `<b style="color:#ffb27a">${i + 1}　${esc(T.name)}</b>　<span class="sub">${flName(e.fl)}${e.room ? '・' + esc(e.room) : ''}・${e.wall}・${hTxt(e)}${e.def ? '・最初の案' : ''}</span>`));
    b.append(el('div', e.top ? '指で引っぱると天板の上を動きます（天板に埋め込むポップアップ式などの例）' : '指で引っぱると壁に沿って動きます', 'sub'));
    const r = el('div');
    if (!e.top) {
      btn(r, '▼ 5cm', () => { e.h = Math.max(5, e.h - 5); save(); rebuild(); panel(); });
      btn(r, '▲ 5cm', () => { e.h = Math.min(260, e.h + 5); save(); rebuild(); panel(); });
    }
    const sel = document.createElement('select'); sel.style.cssText = 'font-size:14px;padding:6px;margin:3px 4px 0 0;border-radius:8px;max-width:100%';
    for (const t of TYPES) { if (e.top && !TOP_OK.has(t.id)) continue; const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; sel.append(o); }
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
  pn.append(el('div', '置く物を選んで、<b>壁をタップ</b>すると置けます（コンセントはキッチンの天板にも置けます）。置いた物は<b>指で引っぱると壁に沿って動き</b>、タップすると選べます（高さ・種類・メモ・消す）', 'sub'));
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
  // 最初の案（12/5 見直し。住宅の電気計画の目安から考えたたたき台）：元に戻す・ぜんぶ消す。どちらも、自分で置いた物はそのまま
  const nd = elec.filter((q) => q.def).length;
  const rr = el('div', null, 'row');
  rr.append(el('div', `最初の案（電気計画の目安と暮らし方から考えたたたき台・${DEFAULTS.length}個）：今 ${nd} 個`, 'sub'));
  if (defNote) rr.append(el('div', esc(defNote), 'sub'));
  const ask = (k, label, sure, f) => btn(rr, st.ask === k ? sure : label, () => { if (st.ask === k) { st.ask = null; f(); } else { st.ask = k; panel(); } }, st.ask === k ? 'on chip' : 'chip');
  ask('reset', '最初の案に戻す', 'もう一度押すと戻します', () => { elec = elec.filter((q) => !q.def); addDefaults(); st.sel = null; st.msg = '最初の案に戻しました（自分で置いた物はそのまま）'; save(); rebuild(); selBox(); panel(); });
  if (nd) ask('clear', '最初の案をぜんぶ消す', 'もう一度押すと消します', () => { elec = elec.filter((q) => !q.def); st.sel = null; st.msg = '最初の案を消しました（自分で置いた物はそのまま）'; save(); rebuild(); selBox(); panel(); });
  pn.append(rr);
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
    st.sel = null; st.pending = null; st.moving = false; st.msg = ''; st.ask = null; selBox();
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
  g.fillText(`${dt.getFullYear()}/${dt.getMonth() + 1}/${dt.getDate()}　間取りは 11/27 のプランシートを元にした大まかなもの。最初の案は電気計画の目安と暮らし方から考えたたたき台（何も決まっていない）${P1205B ? '（玄関まわりは 12/5 の改善案＝案E6：手洗いを框ぎわへ・SC の西は靴・おもちゃ・服（12/16）・玄関の東側は床）' : P1205 ? '（玄関まわりは上野さんの 12/5 案）' : ''}。高さは床から（和室は畳から）の目安`, mx, 88);
  // 凡例
  let lx = mx; g.font = F(18);
  for (const t of TYPES) { const n = elec.filter((e) => e.t === t.id).length; g.fillStyle = hex(t.col); g.beginPath(); g.arc(lx + 9, 116, 9, 0, 7); g.fill(); g.fillStyle = '#333'; const s = `${t.short}${n ? ' ' + n : ''}`; g.fillText(s, lx + 24, 122); lx += g.measureText(s).width + 60; }
  g.fillStyle = '#ffd84a'; g.fillRect(lx, 106, 20, 20); g.fillStyle = '#333'; g.fillText('付箋', lx + 26, 122);
  [1, 2].forEach((fl, k) => {
    const ox = mx + k * (FW + gap), oy = top, f = PLAN && PLAN.floors[k];
    g.fillStyle = '#222'; g.font = F(24, 700); g.fillText(fl === 1 ? '1階' : '2階（ロフトの物もここに）', ox, oy - 12);
    g.save(); g.translate(ox, oy);
    const LR = fl === 2 && window._light && window._light.ROOMS;
    if (f && LR) {
      // 2階：madori の2階は 11/27 の水回りの変更より前なので、部屋は照明計画（light_u.js）の 11/27 の長方形で描く。外壁・手すり・吹抜けは madori から
      const KIND = { senmen: '水回り', datsui: '水回り', bath: '水回り', toil2: '水回り', laundry: '水回り', corr: '通路', yo1: '個室', yo2: '個室', yo3: '個室', wic: '収納' };
      const R2 = LR.filter((r) => r.fl === 2);
      for (const r of f.rooms) { g.fillStyle = COL[r.kind] || '#f4f4f4'; for (const [x0, y0, x1, y1] of r.rects) g.fillRect(x0 * M * S, y0 * M * S, (x1 - x0) * M * S, (y1 - y0) * M * S); }
      for (const r of R2) { g.fillStyle = COL[KIND[r.id]] || '#f4f4f4'; for (const [x0, y0, x1, y1] of r.r) g.fillRect(x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S); }
      g.strokeStyle = '#222'; g.lineWidth = 2.5;
      for (const r of R2) for (const [x0, y0, x1, y1] of r.r) g.strokeRect(x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S);
      g.lineCap = 'square';
      for (const [[x0, y0, x1, y1], k2] of f.walls) {
        if (k2 !== 'ext' && k2 !== 'rail') continue;
        g.lineWidth = k2 === 'ext' ? 6 : 2; g.setLineDash(k2 === 'rail' ? [6, 5] : []);
        g.beginPath(); g.moveTo(x0 * M * S, y0 * M * S); g.lineTo(x1 * M * S, y1 * M * S); g.stroke();
      }
      g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = '#888'; g.strokeRect(600 * S, 372 * S, 345 * S, 258 * S); g.setLineDash([]);   // ロフト（吹抜けの上）
      g.fillStyle = '#666'; g.font = F(17); g.textAlign = 'center';
      const big = (rs) => rs.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
      for (const r of R2) { const [x0, y0, x1, y1] = big(r.r); g.fillText(r.name.replace('（寝室）', ''), (x0 + x1) / 2 * S, (y0 + y1) / 2 * S + 6); }
      g.fillText('吹抜け（上にロフト）', 773 * S, 470 * S); g.fillText('階段', 273 * S, 560 * S);
      g.textAlign = 'left';
    } else if (f) {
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
