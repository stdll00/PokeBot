# チャンピオンズのダブルで連携を検証する

[派生8案・7本の主方針・爆発型の確認結果](RESULTS.md)

[研究一覧](../../README.md) ｜ [SV等での連続爆発・コピー](../reg-h/sweep/REFERENCE.md)

利用者から提供された[パデックさんのチャンネル](https://www.youtube.com/@padeck81)の動画7本の要約を出発点にする。要約には推定が含まれており、映像は直接確認できていない。ここで示すのは各手順を M-D で成立させるために組んだ実験用の構築。日付と動画へのリンクは提供された内容に基づく。以下はすべて Pokémon Showdown の対戦エンジンにおける結果。

[予備9,984戦と派生案の探索](SEARCH.md) ｜ [爆発から毒寿司を作る型と別相手での確認](CONFIRM.md)

## 7本の手順と検証用の違い

[9案・78方針の型](teams.cjs) ｜ [先発・交代の手順](policy.cjs) ｜ [実行ログの観測](events.cjs)

| 参考にした動画（2026年） | ID | M-D で試す連携 |
|---|---|---|
| [12/19 ヘイラッシャ](https://www.youtube.com/watch?v=nnSPPjsSNro) | V001 | メガタブンネがシャリタツのこらえるにドレインキッス。シャリタツをヘイラッシャに交代し、シンプルビーム。タブンネをシャリタツに交代し、しれいとう。毒で退場すればカラミンゴへ |
| [12/12 きずなへんげ](https://www.youtube.com/watch?v=krbPasUFNf4) | V002 | フラエッテ（えいえんのはな）がはなふぶきで味方のじゃくてんほけんを起動し、きょうせいでこだわりメガネを渡す。ゲッコウガのなみのりで巻き込み、きずなへんげときょうえんへ |
| [12/4 攻撃最大の量産](https://www.youtube.com/watch?v=KU6kF9a0ANU) | V003・V008 | ケケンカニとバクーダはそれぞれ別案。どちらもこおりのいぶきを覚えないのでユキメノコを入れ、メガクチートのじこあんじからカラミンゴのきょうえんへ |
| [10/30 ジャローダ](https://www.youtube.com/watch?v=9cXfHcgLNI4) | V004 | オトスパスのたこがためをあまのじゃくの味方に指定。リーフストームの反転と並行して防御と特防が上がるかを測る |
| [10/10 再爆発](https://www.youtube.com/watch?v=frh5iePegPg) | V005 | メガオニゴーリがフリーズスキンで爆発。きあいのタスキを持ったパーモットが耐えてさいきのいのり。次の爆発にはまもるを合わせる |
| [9/26 メガグソクムシャ](https://www.youtube.com/watch?v=-PPpFAdbiXg) | V006 | シャンデラがスキルスワップを覚えられないためゲンガーがもらいびを受け取り、シャンデラがおきみやげ。出てきたグソクムシャがメガシンカしてからゲンガーがもう一度特性を交換する |
| [9/11 メガアブソルZ](https://www.youtube.com/watch?v=TAIKlfLfDX4) | V007・V009 | ゴリランダーはふくろだたきを覚えないので、エルフーンのふくろだたきとゴリランダーのぶんまわすを別案で試す。せいぎのこころを発動させて次のターンにメガシンカ |

## ルールと相手

[全ペアの月別同居率](pairs.csv) ｜ [点数と対照の読み方](METHOD.md) ｜ [メカニクスの確認](mechanics.test.cjs)

同居率表の slots は構築データ順の2枠。装備したメガストーンによる形態を equipped=1 とし、メガ前の表記も別行で残した。形態間の値は足し合わせない。きずなへんげのシミュレータ内の別名 Greninja-Bond は統計の Greninja に対応させる。8〜11月にヘイラッシャ、シャリタツ、カラミンゴは収録されていない。

[ルールと型のチェック](rules.cjs) ｜ [相手の型](sets.csv) ｜ [選出一覧](field.csv) ｜ [行動の決め方](actions.cjs)

- @pkmn/sim と @pkmn/mods をともに0.11.3に固定。`champions` に収録された `gen9championsvgc2026regmd` を使う。レベル50、能力ポイントは1能力32まで、計66。双方とも6匹を TeamValidator で検証し、最初の4匹を決めた順で選出する。登録用に付ける残り2匹は戦わない。
- [2026年11月の使用統計](https://raw.githubusercontent.com/pkmn/smogon/967394d547143d0fde53e7dd84c5e3f058b881e9/data/stats/gen9championsvgc2026.json)から上位72種の型を作り、M-D の合法性を検証。メガシンカ前の特性、特攻に振る2種の配分などは[生成コード](field.cjs)で調整。組ごとに1匹目を先発率に応じて選び、残りは使用率と同居率の重みを1対3にした。相手生成時の欠測は使用率の重みのみ。種族・持ち物の重複、メガ枠の重複、一部の天候や補助役の競合を避けた。予備32組・調整48組・確認128組の間で同一4種を重複させない。実際の対戦履歴の復元ではない。
- 相手はねこだまし、技の誘導、素早さ操作、ワイドガード等を使う。偶数試行の警戒役はまもるやおにび等も使う。互いの型を参照し、同じ相手・試行では乱数の初期値を共有する。行動選択には近似があり、技の処理や勝敗は対戦エンジンに従う。勝率は対人戦の予測ではない。
- 月別の同居率は[8〜11月の統計](usage.cjs)で調べる。月ごとに使用可能なポケモンが違う。M-D の採用率と解釈しない。いずれかの月で5%以上の掲載があれば familiar、掲載があり全て5%未満なら below5。全方向未掲載については、両種が揃う月が4つ、1〜3、0の場合を unlisted、partial、unobserved に分ける。欠測は0%として扱わない。

## 確認試験の事前指定

各案の主方針は順に stack、bond、both、lock、twice、swap、after、both、after。予備と別の128組に1方針あたり8試行ずつ行う。主方針の勝率から、同じ型で積極的に手順を狙わない plain と、同じ4種の攻撃寄りの型 standard の高い方の勝率を引く。選出順まで異なる場合があるため、[一部の手順を抜いた比較](comparisons.cjs)も行う。特に毒寿司は最初からヘイラッシャとシャリタツを出す direct も確認する。自動発動する特性は plain でも働く。確認試験で新たに見つけた好成績の方針は探索として扱う。

## 構築とログ

```bash
cd research/champions
npm ci --ignore-scripts
node --test mechanics.test.cjs
node teams.cjs
node teams.cjs V002 bond
node teams.cjs V001 stack 6
node play.cjs V001 S001 stack 1
node play.cjs V002 S001 bond 1
node play.cjs V003 S004 both 1
node play.cjs V004 S002 lock 1
node play.cjs V005 S023 twice 1
node play.cjs V006 S002 swap 1
node play.cjs V007 S001 after 1
RESUME=1 node run.cjs screen /tmp/champ-screen
RESUME=1 node run.cjs test /tmp/champ-test
node summary.cjs screen /tmp/champ-screen /tmp/preview
node summary.cjs test /tmp/champ-test /tmp/test
# 使用統計をダウンロード済みの場合
node pairs.cjs /tmp/champ-stats /tmp/pairs.csv
```

対戦には同梱の表を使う。[使用統計](usage.cjs)から相手を作り直す場合は `node usage.cjs /tmp/champ-stats --download`、`node field.cjs /tmp/champ-stats /tmp`。対戦の中間結果は出力先の .progress に8組単位で書く。条件を変えた再試行では出力先を替える。
