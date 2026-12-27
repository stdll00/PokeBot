# 勝率で選ぶダブルの4匹

[対人戦13,504戦との比較](PVP.md)も参照。標準AIは初手のまもる・交代が少ない。イッカコノヨなど対人戦と型が異なる組もあり、以下の勝率はこの条件での相対評価に使う。

SV レギュレーションH、Lv.50。対戦シミュレーターの相手用24構築を先発・控え・型まで固定して比較した。ロマン点や同居率による加減点はゼロ。**手動で最初に試すなら雨のイダイトウ♂**。24構築の総当たりで23組中17組に勝ち越し、使用統計から作った200組にも74%勝てた。

## 初手の候補と苦手な相手

- **[雨でリキキリン＋ガチグマに挑む](https://stdll00.github.io/PokeBot/?team=swift&opponent=room)**。あめふらしですいすいが即発動する。イダイトウ♂はこだわりハチマキの「ウェーブタックル」、ペリッパーは「ウェザーボール」などで集中攻撃を狙える。相手が範囲技を使いそうなら「ワイドガード」。晴れを取られたらペリッパーを一度引き、再登場で雨を取り返す。雨なら控えのブリジュラスも「エレクトロビーム」を1ターンで撃てる。
- **[イエッサン♀＋グレンアルマで雨に挑む](https://stdll00.github.io/PokeBot/?team=psychic&opponent=swift)**。200組相手の最多勝。相手の単体攻撃を「このゆびとまれ」で引き受け、グレンアルマが「ワイドフォース」。先に攻められそうなら「てだすけ」で火力を増す。あくタイプや「ワイドガード」には控えのエルレイドの単体技「せいなるつるぎ」も使える。
- **[リキキリン＋ガチグマで晴れに挑む](https://stdll00.github.io/PokeBot/?team=room&opponent=sun)**。先制技をテイルアーマーで防ぎながら「トリックルーム」＋「まもる」。通常のガチグマがかえんだまでやけどになり、こんじょうを乗せた「からげんき」を撃てる。晴れの「おさきにどうぞ」＋「ふんか」には始動前に押し切られやすい。
- **[バンギラス＋ドリュウズで雨に挑む](https://stdll00.github.io/PokeBot/?team=sand&opponent=swift)**。すなかきから「１０まんばりき」で単体を狙う。相手2匹に「じしん」を通すなら、バンギラスのひこうテラスかテレパシーのサーナイトへの交代で味方の被害を避ける。上級AIの6構築では首位。雨のイダイトウ♂には1勝7敗、リキキリン＋ガチグマには7勝1敗。
- **[ガブリアス＋カイリューで晴れに挑む](https://stdll00.github.io/PokeBot/?team=double&opponent=sun)**。天候や素早さ操作の準備を省きたい場合の候補。「じしん」と、いかさまダイスの「スケイルショット」を同時に使える。カイリューがはがねテラスを切ると味方の「じしん」が弱点になる。

初手は手動での選択肢。試合ごとの行動はAIが盤面から決めた。標準AI同士では**雨がサイコフィールドに8勝0敗、サイコフィールドが晴れに7勝1敗、晴れが雨に8勝0敗**。上級AI同士では順に5勝3敗、8勝0敗、8勝0敗。各対面8戦なので、全勝の対面にも負け筋はあり得る。

## 全24構築の成績

各欄は勝数（勝率）。200組に対する勝数順。先発のリンクから手前を自分、奥を上級AIにして対戦できる。上級欄の「—」は未対戦。

| 先発 | 控え | 標準・200組 / 400戦 | 標準・総当たり / 184戦 | 上級・6構築 / 40戦 |
|---|---|---:|---:|---:|
| [イエッサン（♀）＋グレンアルマ](https://stdll00.github.io/PokeBot/?team=psychic&opponent=swift) | エルレイド＋コータス | 326 (81.5%) | 106 (57.61%) | 18 (45%) |
| [ペリッパー＋イダイトウ（♂）](https://stdll00.github.io/PokeBot/?team=swift&opponent=room) | ブリジュラス＋ガオガエン | 296 (74%) | 130 (70.65%) | 20 (50%) |
| [エルレイド＋イエッサン（♀）](https://stdll00.github.io/PokeBot/?team=guard&opponent=sand) | ブリムオン＋ガチグマ | 288 (72%) | 106 (57.61%) | 10 (25%) |
| [バンギラス＋ドリュウズ](https://stdll00.github.io/PokeBot/?team=sand&opponent=swift) | サーナイト＋ヤバソチャ | 286 (71.5%) | 103 (55.98%) | 26 (65%) |
| [ペリッパー＋ブリジュラス](https://stdll00.github.io/PokeBot/?team=rain&opponent=room) | イダイトウ（♂）＋モロバレル | 285 (71.25%) | 116 (63.04%) | — |
| [リキキリン＋ガチグマ](https://stdll00.github.io/PokeBot/?team=room&opponent=sun) | コータス＋ガオガエン | 285 (71.25%) | 128 (69.57%) | 24 (60%) |
| [ガブリアス＋カイリュー](https://stdll00.github.io/PokeBot/?team=double&opponent=swift) | ドドゲザン＋アシレーヌ | 278 (69.5%) | 117 (63.59%) | — |
| [ファイアロー＋ガブリアス](https://stdll00.github.io/PokeBot/?team=burn&opponent=rain) | ブリジュラス＋サーフゴー | 274 (68.5%) | 111 (60.33%) | — |
| [サーフゴー＋ニンフィア](https://stdll00.github.io/PokeBot/?team=spread&opponent=rain) | ガブリアス＋カイリュー | 263 (65.75%) | 86 (46.74%) | — |
| [イエッサン（♂）＋ブリムオン](https://stdll00.github.io/PokeBot/?team=trap&opponent=rain) | コータス＋ガチグマ | 260 (65%) | 116 (63.04%) | — |
| [ドレディア（ヒスイ）＋コータス](https://stdll00.github.io/PokeBot/?team=sun&opponent=psychic) | ポリゴン２＋ガチグマ | 259 (64.75%) | 124 (67.39%) | 22 (55%) |
| [ゴリランダー＋オオニューラ](https://stdll00.github.io/PokeBot/?team=fake&opponent=rain) | ドドゲザン＋カイリュー | 257 (64.25%) | 103 (55.98%) | — |
| [エルフーン＋バクフーン（ヒスイ）](https://stdll00.github.io/PokeBot/?team=speed&opponent=rain) | ガブリアス＋ゴリランダー | 237 (59.25%) | 100 (54.35%) | — |
| [サーフゴー＋コノヨザル](https://stdll00.github.io/PokeBot/?team=ghosts&opponent=rain) | イダイトウ（♂）＋ガオガエン | 227 (56.75%) | 72 (39.13%) | — |
| [エレブー＋サーフゴー](https://stdll00.github.io/PokeBot/?team=redirect&opponent=rain) | カイリュー＋ゴリランダー | 219 (54.75%) | 85 (46.2%) | — |
| [ドーブル＋ガチグマ（アカツキ）](https://stdll00.github.io/PokeBot/?team=thorn&opponent=rain) | ドドゲザン＋ファイアロー | 219 (54.75%) | 63 (34.24%) | — |
| [ヤミカラス＋アシレーヌ](https://stdll00.github.io/PokeBot/?team=haze&opponent=rain) | ガオガエン＋ガブリアス | 213 (53.25%) | 91 (49.46%) | — |
| [キュウコン（アローラ）＋セグレイブ](https://stdll00.github.io/PokeBot/?team=snow&opponent=rain) | オオニューラ＋リキキリン | 208 (52%) | 90 (48.91%) | — |
| [マタドガス（ガラル）＋ケッキング](https://stdll00.github.io/PokeBot/?team=fog&opponent=rain) | カイリュー＋ドドゲザン | 197 (49.25%) | 82 (44.57%) | — |
| [サザンドラ＋ドドゲザン](https://stdll00.github.io/PokeBot/?team=dark&opponent=rain) | ガオガエン＋モロバレル | 195 (48.75%) | 60 (32.61%) | — |
| [モロバレル＋ウルガモス](https://stdll00.github.io/PokeBot/?team=powder&opponent=rain) | ガブリアス＋サーフゴー | 192 (48%) | 76 (41.3%) | — |
| [ヘイラッシャ＋シャリタツ](https://stdll00.github.io/PokeBot/?team=command&opponent=rain) | キラフロル＋カイリュー | 190 (47.5%) | 79 (42.93%) | — |
| [イッカネズミ＋コノヨザル](https://stdll00.github.io/PokeBot/?team=mice&opponent=rain) | サーフゴー＋カイリュー | 131 (32.75%) | 36 (19.57%) | — |
| [ゴチルゼル＋ガオガエン](https://stdll00.github.io/PokeBot/?team=tag&opponent=rain) | イダイトウ（♂）＋エルフーン | 85 (21.25%) | 28 (15.22%) | — |

## ギミック構築とどれくらい差があるか

[バルジーナ＋ノココッチ改良型で砂に挑む](https://stdll00.github.io/PokeBot/?team=K001F&opponent=sand)。この4匹（K001F）は同じ200組に同じ初期乱数・標準AIで **212勝188敗（53%）**。雨のイダイトウ♂が21ポイント、イエッサン♀＋グレンアルマが28.5ポイント上回った。[前回の194勝](../sweep/PIVOT.md)とはAIの行動規則と初期乱数が異なる。構築間の勝率差には4匹の違いが含まれるので、連携自体の効果は前回の同一構築内の比較を参照。

## 試合条件とデータ

- **標準・総当たり**は24構築から2つを選ぶ276組 × 8戦で2,208戦。シミュレーターの対戦相手用で、研究用の初手指定がない構築を使った。天候、寿司、イッカコノヨなどの組み合わせも含む。
- **標準・200組**は[使用率と同居率から合成](../sweep/FIELD.md)した[相手](../sweep/pivot-field.csv)を全員で共有。2024年9〜12月と2025年11月から各40組。相手ごとに同じ2つの初期乱数を各候補に用い、24構築で9,600戦、参考のK001Fで400戦。型は[用意したセット](../sweep/field.txt)に限られる。対人戦や大会での勝率は未測定。
- **上級・6構築**は総当たりの上位3構築に、200組での上位から重複を飛ばして3構築を追加。15組 × 8戦で120戦。対戦相手と乱数も変わるため、標準欄との勝率差だけでAIの影響は切り分けられない。
- 全12,328戦で両側のAIの難度をそろえ、1戦ごとに手前と奥を入れ替えた。引き分けなし。[標準の対戦記録](league-games.csv)・[上級の対戦記録](elite-games.csv)・[K001F](league-reference.csv)の `games` は1文字1戦。Aはa列の勝ち、Bはb列の勝ち、Dは引き分け。奇数戦はaが手前、偶数戦はbが手前。
- [標準集計](league-results.csv)・[上級集計](elite-results.csv)の Up / Down は勝ち越し / 負け越しの相手数。[200組での勝率差](league-diffs.csv)は team から ref を引いたポイント差。相手の4匹を単位に2戦をまとめて3,000回復元抽出し、95%区間を併記した。この相手集合内の目安で、24構築から首位を選んだ影響は補正していない。
- [先発2匹の同居率](league-usage.csv)は[5か月の使用統計](../sweep/HISTORY.md)で確認。例えばドリュウズ採用時のバンギラス同居率は月別で89.04〜92.58%。グレンアルマ採用時のイエッサン♀は60.93〜76.48%。`mateGivenLead` は1匹目採用時の2匹目の同居率、`leadGivenMate` は逆方向。実際に2匹を先発させた率や、4匹セットでの採用率は分からない。

## 再現

リポジトリ直下から実行。集計コマンドはこのディレクトリの対応するCSVを更新する。初期乱数は [league.cjs](league.cjs) の series と対戦番号で固定。

```sh
cd research/reg-h
npm ci
cd arena
node league.cjs league /tmp/rank
node league.cjs pool /tmp/rank
node league.cjs report /tmp/rank
node league.cjs compare /tmp/rank
node league.cjs elite /tmp/rank
node league.cjs final /tmp/rank
node --test league.test.cjs
```

同居率の再集計だけは月別データが必要。[入手手順](../sweep/HISTORY.md)で5ファイルを用意し、`arena` から `node league.cjs usage /tmp/usage` を実行する。
