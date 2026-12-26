# 1か月だけでは見えない並びを探す

[全方向のデータ](history.csv) ｜ [集計コード](history.cjs) ｜ [追加の戦術と選出](extensions.csv) ｜ [対戦の再現](METHOD.md)

2024年12月時点での候補を固定した上で、5つの集計月について双方向の同居率を再確認した。どちらかの月・向きで高い値が見つかる組を主な候補から外すため、掲載値の最大を使う。空欄は全て欠測のまま。複数の月を合算した採用率の推定は行わない。

| band | 定義 | 今回の1,177組 |
|---|---|---:|
| familiar | どこかで5%以上 | 386 |
| below5 | 少なくとも1つの掲載値があり全て5%未満 | 627 |
| unlisted | 5か月全てで両種の集計があり、同居率は全10方向で未掲載 | 21 |
| sparse | 同居率は全方向で未掲載、片方以上の種族が集計表にない月あり | 143 |

集計単位は先発左・右の種名の組。元の候補表と追加分の全組を載せたCSVには前回対戦済みの11組も入る。`directions` はデータのある方向数、`both` は両者が掲載された月数、`adequate` は両者の記録数が各500以上の月数。片方の種族に記録がある場合、もう片方が種族一覧に載っていなくても同居率だけ載ることがある。フォルム名は集計表の表記にそのまま対応させ、欠けた別フォルムを合算しない。単独の大会・動画などで知られている戦術を見分けるには別途出典が必要。

たとえばユキメノコ＋オコリザルは2024年12月の最大が0.35%でも、同年11月は17.68%になる。逆にアメモース＋シロデスナは12月の両方向が未掲載でも10月に0.20%と0.21%が見つかる。1か月の欠測だけを理由に珍しさを加点しない。

## 公開統計の出典

pkmn/smogon の月別集計。2024年の4か月に加え、同じレギュレーションHが再登場した2025年11月も照合に使用した。月別ファイルにはレギュレーションの識別子がないため、[当時のShowdownの設定](https://github.com/smogon/pokemon-showdown/blob/9fae1b8a01bbde578343a541a1b68117d6c32bfd/config/formats.ts#L236-L274)・登場種族を併せて確認した。2025年11月の値は補助情報。検証用のルールは全て gen9vgc2024regh。

| 月 | 集計試合数 |
|---|---:|
| [2024年9月](https://raw.githubusercontent.com/pkmn/smogon/d4ef1979fab1a73802d68e42ee245b1fa51b4a06/data/stats/gen9vgc2024.json) | 1,569,067 |
| [2024年10月](https://raw.githubusercontent.com/pkmn/smogon/fa1e380435e5f06d8b00e580020b7d81201f4e4b/data/stats/gen9vgc2024.json) | 1,305,337 |
| [2024年11月](https://raw.githubusercontent.com/pkmn/smogon/5b20ce23c2b2936ba7899d58d17efab540d18410/data/stats/gen9vgc2024.json) | 965,304 |
| [2024年12月](https://raw.githubusercontent.com/pkmn/smogon/76563ef448c5474602fdb10ec8bf10bb418bd6e8/data/stats/gen9vgc2024.json) | 554,433 |
| [2025年11月](https://raw.githubusercontent.com/pkmn/smogon/e10e183404c617cc4cd4cb93c18e7231e8240ac4/data/stats/gen9vgc2025.json) | 301,347 |

## 再現

`research/reg-h` から実行。最初の行だけ外部取得が必要。保存済みの各月のファイルがあれば `--download` を省略できる。取得元のコミットと SHA-256 を固定した。

```bash
node sweep/history.cjs /tmp/usage --download > /tmp/history.csv
node sweep/extensions.cjs /tmp/usage/202412.json > /tmp/extensions.csv
node sweep/extensions.cjs E032
node sweep/play.cjs E032 attack core 1
EXTENDED=1 node sweep/screen.cjs /tmp/extra 4
EXTENDED=1 node sweep/report.cjs /tmp/extra /tmp/extra
```

追加分は[起動技と対象のリスト](extensions.cjs)と[追加の型](extensions.txt)から生成する。元の候補表にあるペアと初回のイッカネズミ＋コノヨザルを除く。E202 は初回のイッカネズミ＋グレンアルマの起動技をふくろだたきに変更した参考例で、定番に該当する。登録後、全4匹を TeamValidator で検証した。

初手の味方技が先に出ると予想したとき、[受け手の攻撃選択](forecast.cjs)では能力上昇やふんどのこぶし等を概算する。Sで始まる探索はこの予測を使わない。予測は行動選択のみに用いる。技の成否・速度変化・ダメージ・勝者はエンジンの処理、加点は実行ログに従う。なげつけるは消費アイテムが1個、爆発＋おはかまいりは蘇生なしのため、この2系統は `plain` と `core` のみ。他は `once` も実施する。
