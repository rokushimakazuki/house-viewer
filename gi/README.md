# 家の中の光のデータ（gi_u.js が読む）

12.5cm ごとの点（86×56×75）に、明るさ・色・光の向きを入れたもの。

- `sky.bin` 空の光 ／ `sun0〜20.bin` 日差し（冬至・春分・夏至 × 日の出から日の入りまでの 7 時刻）
- `lamp0〜23.bin` 部屋ごとの照明 ／ `lampall.bin` 全部点けたとき
- `meta.json` 部屋の並び・明るさの基準・窓のない部屋

間取り・家具の置き方・照明の位置を大きく変えたら、作り直す（色を変えるだけなら不要。提案Aの色で計算している）：
1. `node export.js`（手元のサーバーで開いた 3D から形・色・照明を書き出す） 2. `python3 hdr.py`（空） 3. `python3 prep.py`
4. `g++ -O3 -march=native -ffast-math -fopenmp -o bake bake.cpp && ./bake 640`（4コアで約20分。道具は tools の中） 5. `python3 encode.py`
gi_u.js の VER を上げる。
